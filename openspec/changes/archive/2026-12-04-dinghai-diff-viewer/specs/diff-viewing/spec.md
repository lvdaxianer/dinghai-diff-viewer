# Spec Delta

## Purpose

Provides a focused, embeddable way to browse code changes: users choose a file from a navigator and read one file's unified diff without the complexity of a full review workspace.

## ADDED Requirements

### Requirement: Files are navigable from a file list

The viewer SHALL present every diff file in a selectable file list with its path, status, and change summary when that metadata is available.

#### Scenario: Select a file
- **WHEN** the user selects a file in the navigator
- **THEN** the focused pane displays that file and marks the selection as active

### Requirement: The focused pane shows one unified diff

The viewer SHALL display the active file as a unified diff with line numbers, context lines, added lines, deleted lines, and hunk boundaries where available.

#### Scenario: Read an active file
- **WHEN** a file contains added and deleted lines
- **THEN** the focused pane distinguishes both change types from context without relying on color alone

### Requirement: Keyboard navigation is supported

The viewer SHALL provide predictable keyboard paths to move between files, preserve visible focus, and return focus to the selected file after the focused pane changes.

#### Scenario: Move to the next file
- **WHEN** the viewer has focus and the user presses the configured next-file shortcut or right arrow
- **THEN** the next file becomes active and the focused pane updates without losing the viewer's orientation

### Requirement: Empty and boundary states are explicit

The viewer SHALL provide distinct states for no changed files, a file with no hunks, an invalid file selection, and content that exceeds the available width or height.

#### Scenario: No changed files
- **WHEN** the normalized document contains no files
- **THEN** the viewer shows an empty state instead of an empty code canvas

### Requirement: Large diffs remain operable

The viewer SHALL keep file selection, keyboard navigation, and visible focus usable when a document contains many files or long hunks.

#### Scenario: Browse a large document
- **WHEN** the document exceeds the initial viewport by a large amount
- **THEN** the viewer bounds rendering work and allows the user to continue navigating without overlapping or frozen controls
