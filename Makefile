build-all: build build-types

build:
	node esbuild.config.mjs production

build-types:
	pnpm exec tsc