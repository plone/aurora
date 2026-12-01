# Project settings
include variables.mk

# Allow setting the language for backend-docker-start. Default is `en`.
SITE_DEFAULT_LANGUAGE ?=en

# Sphinx variables
# You can set these variables from the command line.
SPHINXOPTS      ?=
VALEOPTS        ?=
# Internal variables.
SPHINXBUILD     = "$(realpath bin/sphinx-build)"
SPHINXAUTOBUILD = "$(realpath bin/sphinx-autobuild)"
DOCS_DIR        = ./docs/
BUILDDIR        = ../_build
ALLSPHINXOPTS   = -d $(BUILDDIR)/doctrees $(SPHINXOPTS) .
VALEFILES       := $(shell find $(DOCS_DIR) -type f -name "*.md" -print)

# Recipe snippets for reuse

CHECKOUT_BASENAME="$(shell basename $(shell realpath ./))"
CHECKOUT_BRANCH=$(shell git branch --show-current)
CHECKOUT_TMP=../$(CHECKOUT_BASENAME).tmp
CHECKOUT_TMP_ABS="$(shell realpath $(CHECKOUT_TMP))"

.PHONY: test-colors
test-colors:
	@echo "$(RED)This is red$(RESET)"
	@echo "$(GREEN)This is green$(RESET)"
	@echo "$(YELLOW)This is yellow$(RESET)"
	@echo "$(CYAN)This is cyan$(RESET)"

# Top-level targets

.PHONY: all
all: help

# Add the following 'help' target to your Makefile
# and add help text after each target name starting with ' ##'
# to return a pretty list of targets and their descriptions.
.PHONY: help
help: ## This help message
	@echo -e "$$(grep -hE '^\S+:.*##' $(MAKEFILE_LIST) | sed -e 's/:.*##\s*/:/' -e 's/^\(.\+\):\(.*\)/$(CYAN)\1$(RESET):\2/' | column -c2 -t -s :)"

.PHONY: start
start: ## Starts Plone Aurora in development mode
	pnpm start

.PHONY: start-publicui
start-publicui: ## Starts Plone Aurora in development mode (Public UI only)
	pnpm start:publicui

.PHONY: build
build: ## Build a production bundle for distribution
	pnpm build

.PHONY: build-publicui
build-publicui: ## Build a production bundle for distribution (Public UI only)
	pnpm build:publicui

.PHONY: test
test: ## Run Plone Aurora unit tests
	pnpm test

.PHONY: clean
clean: ## Clean development environment
	find . -name "node_modules" -type d -prune -not -path "./packages/**/__tests__/*" -exec rm -rf {} \;


.PHONY: install
install: ## Set up development environment
	# Setup ESlint for VSCode
	pnpm i
	node packages/scripts/vscodesettings.js
	make build-deps

##### Documentation

bin/python: ## Create a Python virtual environment with the latest pip, and install documentation requirements
	python3 -m venv . || virtualenv --clear --python=python3 .
	bin/python -m pip install --upgrade pip
	@echo "Python environment created."
	bin/pip install -r requirements-docs.txt
	@echo "Requirements installed."

.PHONY: docs-distclean
docs-distclean:  ## Clean Python virtual environment
	rm -rf bin include lib
	@echo "Cleaned Python virtual environment."

.PHONY: docs-clean
docs-clean:  ## Clean docs build directory
	cd $(DOCS_DIR) && rm -rf $(BUILDDIR)/
	@echo "Cleaned docs build directory."

.PHONY: docs-news
docs-news:  ## Create or update the symlink from docs to volto package
	if [ -f /tmp/foo.txt ]; then rm docs/news; fi
	ln -snf ../packages/volto/news docs/news
	@echo "Symlink to Plone Aurora news created or updated.";

.PHONY: docs-html
docs-html: bin/python docs-news  ## Build html
	cd $(DOCS_DIR) && $(SPHINXBUILD) -b html $(ALLSPHINXOPTS) $(BUILDDIR)/html
	@echo
	@echo "Build finished. The HTML pages are in $(BUILDDIR)/html."

.PHONY: docs-livehtml
docs-livehtml: bin/python docs-news  ## Rebuild Sphinx documentation on changes, with live-reload in the browser
	cd "$(DOCS_DIR)" && ${SPHINXAUTOBUILD} \
		--ignore "*.swp" \
		-b html . "$(BUILDDIR)/html" $(SPHINXOPTS)

.PHONY: docs-linkcheck
docs-linkcheck: bin/python docs-news  ## Run linkcheck
	cd $(DOCS_DIR) && $(SPHINXBUILD) -b linkcheck $(ALLSPHINXOPTS) $(BUILDDIR)/linkcheck
	@echo
	@echo "Link check complete; look for any errors in the above output " \
		"or in $(BUILDDIR)/linkcheck/ ."

.PHONY: docs-linkcheckbroken
docs-linkcheckbroken: bin/python docs-news  ## Run linkcheck and show only broken links
	cd $(DOCS_DIR) && $(SPHINXBUILD) -b linkcheck $(ALLSPHINXOPTS) $(BUILDDIR)/linkcheck | GREP_COLORS='0;31' grep -wi "broken\|redirect" --color=always | GREP_COLORS='0;31' grep -vi "https://github.com/plone/aurora/issues/" --color=always && if test $$? -eq 0; then exit 1; fi || test $$? -ne 0

.PHONY: docs-vale
docs-vale: bin/python docs-news  ## Install (once) and run Vale style, grammar, and spell checks
	bin/vale sync
	bin/vale --no-wrap $(VALEOPTS) $(VALEFILES)
	@echo
	@echo "Vale is finished; look for any errors in the above output."

.PHONY: docs-rtd-pr-preview
docs-rtd-pr-preview: ## Build previews of pull requests that have documentation changes on Read the Docs via CI
	pip install -r requirements-docs.txt
	cd $(DOCS_DIR) && sphinx-build -b html $(ALLSPHINXOPTS) ${READTHEDOCS_OUTPUT}/html/

.PHONY: docs-test
docs-test: docs-clean docs-linkcheckbroken docs-vale  ## Clean docs build, then run linkcheckbroken, vale

##### Build

packages/registry/dist: $(shell find packages/registry/src -type f)
	pnpm build:registry

packages/icons/dist: $(shell find packages/icons/src -type f)
	pnpm build:icons

packages/quanta/dist: $(shell find packages/quanta/src -type f)
	pnpm build:quanta

packages/components/dist: $(shell find packages/components/src -type f)
	pnpm build:components

packages/client/dist: $(shell find packages/client/src -type f)
	pnpm build:client

packages/helpers/dist: $(shell find packages/helpers/src -type f)
	pnpm build:helpers

packages/react-router/dist: $(shell find packages/react-router/src -type f)
	pnpm build:react-router

packages/devtools/dist: $(shell find packages/devtools/src -type f)
	pnpm build:devtools

# The compiled CSS for apps without Tailwind, such as Volto. It compiles the
# classes of the control panels and of the Quanta components they render.
packages/controlpanels/dist/controlpanels.css: packages/controlpanels/build-css.mjs $(shell find packages/controlpanels/src packages/quanta/src packages/icons/src packages/theming/styles -type f)
	pnpm build:controlpanels

.PHONY: build-deps
build-deps: packages/registry/dist packages/icons/dist packages/quanta/dist packages/components/dist packages/client/dist packages/react-router/dist packages/helpers/dist packages/devtools/dist packages/controlpanels/dist/controlpanels.css  ## Build dependencies

##### Release

.PHONY: release-notes-copy-to-docs
release-notes-copy-to-docs: ## Copy release notes into documentation
	cp CHANGELOG.md docs/release-notes/index.md
	git add docs/release-notes/index.md

##### Docker containers

.PHONY: backend-docker-start
backend-docker-start: ## Starts a Docker-based backend for development
	docker run -it --rm --name=backend -p 8080:8080 -v volto-backend-data:/data -e SITE=Plone -e ADDONS='$(KGS)' -e PROFILES='$(BACKEND_PROFILES)' -e SITE_DEFAULT_LANGUAGE='$(SITE_DEFAULT_LANGUAGE)' $(DOCKER_IMAGE)

.PHONY: backend-docker-start-no-cors
backend-docker-start-no-cors: ## Starts the Docker-based backend without CORS in detached mode (daemon)
	docker run -it --rm --name=backend -p 8080:8080 -e SITE=Plone -e ADDONS='$(KGS)' -e PROFILES='$(BACKEND_PROFILES)' -e CORS_=true $(DOCKER_IMAGE)

.PHONY: frontend-docker-start
frontend-docker-start: ## Starts a Docker-based frontend for development
	echo "This should start a container with the Plone Aurora frontend for demo purposes..."

##### Acceptance tests
######### Dev mode Acceptance tests

.PHONY: acceptance-frontend-dev-start
acceptance-frontend-dev-start: ## Start acceptance frontend in development mode, with the test add-on
	PLONE_DEVTOOLS=false PLONE_TEST_ADDON=1 PLONE_API_PATH=http://localhost:55001/plone pnpm --filter @plone/aurora start

######### Plone Aurora Acceptance tests

# The acceptance image starts robot-server directly, without the entrypoint
# that installs ADDONS, so it installs $(KGS) itself first.
ACCEPTANCE_BACKEND_ARGS=--rm -p 55001:55001 -e APPLY_PROFILES=plone.app.contenttypes:plone-content,plone.restapi:default,plone.volto:default,$(BACKEND_PROFILES),plone.app.discussion:default --entrypoint bash $(DOCKER_IMAGE_ACCEPTANCE) -c '$(if $(KGS),/app/bin/pip install $(KGS) && )exec /app/bin/robot-server plone.app.robotframework.testing.VOLTO_ROBOT_TESTING'

.PHONY: acceptance-backend-start
acceptance-backend-start: ## Start backend acceptance server
	docker run -it $(ACCEPTANCE_BACKEND_ARGS)

.PHONY: ci-acceptance-backend-start
ci-acceptance-backend-start: ## Start backend acceptance server in headless mode for CI
	docker run -i $(ACCEPTANCE_BACKEND_ARGS)

.PHONY: acceptance-frontend-prod-start
acceptance-frontend-prod-start: ## Start acceptance frontend in production mode, with the test add-on
	PLONE_TEST_ADDON=1 pnpm --filter @plone/aurora build && PLONE_API_PATH=http://localhost:55001/plone pnpm --filter @plone/aurora start:prod

.PHONY: nick-start
nick-start: ## Start Nick and PostgreSQL for local development
	docker compose -p aurora-nick -f compose.nick.yml up -d --wait

.PHONY: nick-stop
nick-stop: ## Stop Nick, preserving its data
	docker compose -p aurora-nick -f compose.nick.yml down

.PHONY: nick-shared-test-start
nick-shared-test-start: ## Build and start the isolated Nick acceptance backend
	docker compose -p aurora-nick-fixture -f acceptance/nick-addon/compose.yml up -d --build --wait

.PHONY: nick-shared-test-frontend
nick-shared-test-frontend: ## Start the frontend against the isolated Nick test backend, with the test add-on
	PLONE_TEST_ADDON=1 pnpm --filter @plone/aurora build && PLONE_API_PATH=http://localhost:$${NICK_ACCEPTANCE_PORT:-55002} pnpm --filter @plone/aurora start:prod

.PHONY: nick-shared-test-stop
nick-shared-test-stop: ## Remove the isolated Nick test backend and its disposable data
	docker compose -p aurora-nick-fixture -f acceptance/nick-addon/compose.yml down --volumes

.PHONY: acceptance-test
acceptance-test: ## Start Cypress in interactive mode
	pnpm exec playwright test --ui

.PHONY: ci-acceptance-test
ci-acceptance-test: ## Run cypress tests in headless mode for CI
	pnpm exec playwright test

.PHONY: ci-acceptance-test-run-all
ci-acceptance-test-run-all: ## With a single command, start both the acceptance frontend and backend acceptance server, and run Cypress tests in headless mode
	$(NODEBIN)/start-test "make ci-acceptance-backend-start" http-get://localhost:55001/plone "make acceptance-frontend-prod-start" http://localhost:3000 "make ci-acceptance-test"

# include local overrides if present
-include Makefile.local
-include ../../../Makefile.local
