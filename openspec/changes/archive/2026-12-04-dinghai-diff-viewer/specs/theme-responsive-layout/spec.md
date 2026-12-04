# Spec Delta

## Purpose

Allows the viewer to remain readable and operable inside host applications with different color systems, density preferences, and available container sizes.

## ADDED Requirements

### Requirement: The viewer supports explicit theme modes

The viewer SHALL support inherited, light, dark, and system theme modes, with inherited mode using host-provided theme context when available.

#### Scenario: Follow the host theme
- **WHEN** the viewer is configured for inherited mode and the host theme changes
- **THEN** the viewer updates its semantic surfaces, text, borders, and change markers without changing the active file or scroll position

### Requirement: Theme tokens are overridable

The viewer SHALL expose semantic tokens for surfaces, text, borders, focus, added lines, deleted lines, and selected files so a host can customize appearance without replacing component behavior.

#### Scenario: Apply custom tokens
- **WHEN** a host supplies valid custom theme tokens
- **THEN** the viewer applies them consistently to the corresponding semantic states

### Requirement: Layout adapts to the host container

The viewer SHALL adapt its navigation and focused diff layout to the available container width rather than requiring a fixed viewport size.

#### Scenario: Narrow container
- **WHEN** the host container becomes too narrow for the side-by-side navigator and focused pane
- **THEN** the file navigator becomes collapsible or overlayed while the focused diff remains readable and operable

### Requirement: Narrow-screen content remains readable

The viewer SHALL preserve code readability through horizontal scrolling, stable line-number alignment, non-overlapping controls, and touch-usable targets on narrow containers.

#### Scenario: Long code line on mobile width
- **WHEN** a changed line exceeds the available narrow-screen width
- **THEN** the line remains accessible through horizontal scrolling and does not cause the file controls to overlap the code

### Requirement: Visual meaning is accessible

The viewer SHALL provide visible focus, reduced-motion-compatible transitions, and non-color indicators for added and deleted lines.

#### Scenario: High contrast or reduced motion
- **WHEN** the host or user requests high contrast or reduced motion
- **THEN** the viewer preserves the meaning of changes and disables non-essential motion without removing navigation feedback
