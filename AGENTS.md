# TypeScript formatting rules

- Do not start comments with `/**`; use `/*` instead.
- Use an indent of 4 spaces for new files.
- Do not use semicolons when TypeScript can infer statement termination.
- Keep imports and exports on one line unless they exceed 120 characters. When wrapping is needed, use as few lines as possible while keeping the result neat and readable.
- Use at most four import blocks, separated by blank lines: third-party libraries, child components (in component files), other local project files, and `import type` statements. Omit blocks that are not needed.
- Within each import block, order imports by package name.
- In component files, imports of child components MUST be in their own separate import block, contain no non-component imports, and be sorted by import path.
- When adding an import, use the shorter directory path when the target directory has an `index.ts` file. For example, use `import type { Project } from 'iris/models'` rather than `import type { Project } from 'iris/models/Project'`.
- When declaring an object type, do not include `| null` in the type declaration. Add `| null` where the type is used so it is clear that the value can be null.
- Exported types that are used from another directory path must be placed in the `types` directory, with a filename matching the type name.
- Within a file, define types, constants, and other declarations before they are used.
- Use short single-letter names for function arguments, especially in short utility functions, when the argument's type makes its
  meaning obvious. Prefer `const getFormValues = (a: RiskAssessment) =>` over repeating the type name as a verbose argument such
  as `const getFormValues = (assessment: RiskAssessment) =>`.
- Do not use wordy or verbose names for props, variables, or arguments when a shorter name is obvious from the context. For
  example, prefer `selected` over `selectedReviews` when the type already makes clear that the values are reviews.
- When passing a literal value to a function argument, add a short comment naming the argument when it improves readability. For example, `true  // attemptTokenRefresh`.
- When using a selector whose return type is clearly defined, append an inline comment stating the return type. Use two spaces before the comment. For example, `const tracks = useSelector(selectVesselTracks(runMmsi))  // FeatureCollection | null`. Do not add the comment when the hook returns a function, because function types are generally too complex and long for an inline comment.
- Do not add a child component to `index.ts` when it is used only by another component in the same directory.
- Define function components as arrow-function constants, for example `const VesselTripsOverlay = (props: Props) => {`, rather
  than using function declarations such as `function VesselTripsOverlay(props: Props) {`.
- Function components should accept `props: Props` and destructure the required non-callback values on the first line of the
  component body. Do not destructure callback functions; call them through `props`, for example `props.onSidebarVisible()`.
- When passing a constant object or array value to a component prop, define it as a `const` outside the component and pass the
  constant instead of creating a new value during each render. This avoids unnecessary re-renders.

```tsx
const Options = [
    { label: '>', value: 'moreThan' },
    { label: '>=', value: 'moreThanOrEqual' },
    { label: '<', value: 'lessThan' },
    { label: '<=', value: 'lessThanOrEqual' }
]

// ...

<Select options={Options} />
```

- When creating a component, place its styling in a separate `css` section using styled-components. Pass the theme to `css`,
  and directly default-export the styled component. Do not create an intermediate constant such as `StyledComponentName`.
  Do not add blank lines within the CSS template. When a component has its own file and is exported, always include the `css`
  section and pass the theme, even when there is no styling yet and the theme is unused.

```tsx
const css = (theme: ColorTheme) => `
    background: ${theme.loiteringModule.form.background};
    width: 300px;
`

export default styled(AssessmentPanel)<Props>`
    ${({theme}) => css(theme)}
`
```
