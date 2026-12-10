import cx from 'clsx';
import config from '@plone/registry';
import { hasBlocksData } from '@plone/helpers';
import { useLoaderData, useRouteLoaderData } from 'react-router';
import type { Content, FieldSchema, RootLoaderData } from '@plone/types';
import RenderBlocks from '../blocks/RenderBlocks';
import DocumentTitle from '../components/DocumentTitle/DocumentTitle';
import { getViewWidget } from '../helpers/viewWidgets';
import styles from './DefaultView.module.css';

/** The schema of a content type, as `@types/<type>` gives it. */
export interface ContentSchema {
  fieldsets: Array<{ id: string; title: string; fields: string[] }>;
  properties: Record<string, FieldSchema>;
}

/**
 * The data that the route rendering the view gives it: the content route of
 * `@plone/publicui` loads the schema of a content without blocks.
 */
export interface DefaultViewLoaderData {
  contentSchema?: ContentSchema;
}

/** The fieldsets that the view leaves out, like Volto's. */
const EXCLUDED_FIELDSETS = ['categorization', 'dates', 'ownership', 'settings'];

/**
 * The view of a content without a view of its own. It renders the blocks of
 * a content with blocks. Of a content without, like Volto's default view, the
 * value of each field of its content type, by fieldset, with the field's view
 * widget (`getViewWidget`).
 */
export default function DefaultView() {
  const rootData = useRouteLoaderData<RootLoaderData>('root');
  const routeData = useLoaderData() as DefaultViewLoaderData | undefined;
  const Container = config.getComponent('Container').component!;

  if (!rootData) {
    return null;
  }

  const { content } = rootData;

  if (hasBlocksData(content)) {
    return <RenderBlocks content={content} />;
  }

  const schema = routeData?.contentSchema;

  return (
    <Container width="default" className={cx(styles.view, 'default-view')}>
      {schema ? (
        <ContentFields content={content} schema={schema} />
      ) : (
        <DocumentTitle>{content.title}</DocumentTitle>
      )}
    </Container>
  );
}

function ContentFields({
  content,
  schema,
}: {
  content: Content;
  schema: ContentSchema;
}) {
  const fieldsets = schema.fieldsets.filter(
    (fieldset) => !EXCLUDED_FIELDSETS.includes(fieldset.id),
  );

  return (
    <>
      {fieldsets.map((fieldset) => (
        <div className="fieldset" key={fieldset.id}>
          {fieldset.id !== 'default' && <h2>{fieldset.title}</h2>}
          {fieldset.fields.map((name) => {
            const field = { ...schema.properties[name], id: name };
            const Widget = getViewWidget(field);
            const value = content[name as keyof Content];
            // The title is the page's heading, without a label.
            return name === 'title' ? (
              <Widget key={name} value={value} />
            ) : (
              <dl className="field" key={name}>
                <dt title={name}>{field.title ?? name}:</dt>
                <dd>
                  <Widget value={value} />
                </dd>
              </dl>
            );
          })}
        </div>
      ))}
    </>
  );
}
