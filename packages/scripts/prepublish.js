import { Plugin } from 'release-it';

const NPM_BASE_URL = 'https://www.npmjs.com';
const NPM_PUBLIC_PATH = 'package';

// Stages the package on npm instead of publishing it. Staging needs no
// two-factor authentication, so a release of many packages asks for it only
// once, in `pnpm prereleaser --approve`, which publishes the staged versions.
//
// A prerelease gets its identifier as the distribution tag. The `tag` option
// of the plugin in `.release-it.json` overrides it: the tag of a staged
// version can't change, and `dist-tag` doesn't work on it until it's approved.
class PrePublishReleaseItPlugin extends Plugin {
  constructor(...args) {
    super(...args);

    this.registerPrompts({
      prePublishPrompt: {
        type: 'confirm',
        message: (context) =>
          `Are you sure you want to stage ${context.npm.name}@${this.getTag()} on npm?`,
        default: true,
      },
    });
  }

  disablePlugin() {
    return 'npm';
  }

  getName() {
    return 'plonePrePublish';
  }

  getTag() {
    const { isPreRelease, preReleaseId } = this.config.getContext();
    return this.options.tag ?? (isPreRelease ? preReleaseId : 'latest');
  }

  getPackageUrl() {
    const baseUrl = NPM_BASE_URL;
    const publicPath = NPM_PUBLIC_PATH;
    return `${baseUrl}/${publicPath}/${this.config.getContext().npm.name}`;
  }

  async beforeRelease() {
    const tag = this.getTag();
    const dryRunArg = this.config.isDryRun ? '--dry-run' : '';
    // This value could be set either on .release-it.json or passed via
    // command line with --no-plonePrePublish.publish
    const pluginOptions = this.config.options?.plonePrePublish;
    const publish = pluginOptions ? (pluginOptions.publish ?? true) : true;
    if (publish) {
      await this.step({
        enabled: true,
        task: () =>
          this.exec(
            `pnpm stage publish${tag ? ` --tag ${tag}` : ''}${dryRunArg ? ` ${dryRunArg}` : ''} --no-git-checks`,
            {
              options: { write: false },
            },
          ).then(() => {
            this.setContext({ isReleased: true, isStaged: true });
          }),
        label: 'Staging on npm...',
        prompt: 'prePublishPrompt',
      });
    } else {
      this.setContext({ isReleased: true });
    }
  }

  afterRelease() {
    const { isReleased, isStaged } = this.getContext();
    if (isReleased) {
      this.log.log(`🔗 ${this.getPackageUrl()}`);
    }
    if (isStaged) {
      this.log.log(
        'The version is staged. Publish it with `pnpm prereleaser --approve`.',
      );
    }
  }
}

export default PrePublishReleaseItPlugin;
