# Spec Delta

## Purpose

Provides one stable diff document contract while allowing consumers to supply structured changes, unified patches, or old and new file content from their existing tooling.

## ADDED Requirements

### Requirement: Structured diff documents are accepted

The viewer SHALL accept a `DiffDocument` containing file metadata, change status, hunks, and typed diff lines without requiring consumers to reformat it.

#### Scenario: Render a structured document
- **WHEN** a consumer supplies a valid `DiffDocument`
- **THEN** the viewer exposes the supplied files and hunks in their declared order

### Requirement: Unified patches are normalized

The viewer SHALL accept unified diff text and normalize file paths, file status, hunk ranges, and line types into the same `DiffDocument` behavior.

#### Scenario: Parse a multi-file patch
- **WHEN** a consumer supplies a valid unified patch containing added, modified, or deleted files
- **THEN** the viewer presents the same navigable file model as structured input

### Requirement: Old and new file content is normalized

The viewer SHALL accept old and new text content for one or more files and produce equivalent line-level additions, deletions, and context entries.

#### Scenario: Compare two file versions
- **WHEN** a consumer supplies matching file paths with old and new content
- **THEN** the viewer exposes a normalized diff for each file

### Requirement: Invalid input is reported safely

The viewer SHALL reject malformed or ambiguous input with a user-readable error state and SHALL NOT render stale data as if it represented the invalid input.

#### Scenario: Malformed patch input
- **WHEN** parsing fails for the supplied input
- **THEN** the viewer shows an error state that identifies the input problem and preserves no misleading diff rows
