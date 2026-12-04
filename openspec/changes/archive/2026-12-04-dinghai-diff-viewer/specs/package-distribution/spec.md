# Spec Delta

## Purpose

Defines the published package artifacts and compatibility contract so consumers can choose modern module imports or a compressed ES5 browser bundle without guessing which runtime responsibilities remain with the host.

## ADDED Requirements

### Requirement: Modern module artifacts are published

The package SHALL publish an ESM entry, a CommonJS entry, TypeScript declarations, and importable CSS assets through an explicit package export map.

#### Scenario: Install in a modern bundler
- **WHEN** a consumer imports the package from ESM or CommonJS and imports its CSS entry
- **THEN** the package resolver finds the corresponding JavaScript, declaration, and CSS artifacts without reaching into private source paths

### Requirement: ES5 browser artifacts are published

The package SHALL publish a readable and a minified browser bundle whose generated JavaScript syntax targets ES5, while documenting that missing Web Platform APIs are not implicitly polyfilled.

#### Scenario: Use the minified legacy bundle
- **WHEN** a consumer selects the documented browser bundle
- **THEN** the bundle contains ES5-compatible syntax, is minified, and the documentation identifies any required host polyfills

### Requirement: Build artifacts are reproducible and bounded

The release build SHALL generate only documented package artifacts and SHALL fail when the legacy or modern output cannot be produced.

#### Scenario: Run the production build
- **WHEN** a consumer or maintainer runs the documented build command
- **THEN** all declared artifact classes are generated and no undocumented build output is required for package use
