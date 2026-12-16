# Responsive and Mobile

## Window and container resize

The grid recalculates its layout when the window is resized and when its container changes size (for example a side panel that collapses, a split view or a tab that becomes visible), through a `ResizeObserver`.

When the new layout only makes the grid's own scrollbar appear or disappear, the grid keeps that layout instead of recalculating it again, so it does not flicker between two sizes: the items can be off by the width of the scrollbar.

`disableWindowResize: true` turns both off. Then call `api.resize()` whenever the size of the grid changes. See [API](API).

## Mobile layout

When the grid is narrower than `mobileBreakpoint` (default `640` pixels), items are stacked in a single column:

- the order follows the desktop layout, row by row and left to right, through the CSS `order` of the items; with `keepOrderInMobile: false` they keep the order of the DOM;
- items take the full width, or `fixedColWidth` with `keepFixedWidthInMobile: true`;
- the height keeps the proportions of the item (`rows × width / cols`), or the desktop height with `keepFixedHeightInMobile: true` (`rows × fixedRowHeight` plus the margins between the rows, or `rows × fixedRowHeight - margin` with [`ignoreMarginInRow`](Grid-Types#ignoremargininrow) in the `fixed` and `verticalFixed` grids);
- drag and resize are disabled;
- `<gridster>` gets the `mobile` class.

| Option                    | Default | Description                                                    |
| ------------------------- | ------- | -------------------------------------------------------------- |
| `mobileBreakpoint`        | `640`   | Width below which the mobile layout is used; `0` never uses it |
| `useBodyForBreakpoint`    | `false` | Compare with the width of `<body>` instead of the grid         |
| `keepFixedHeightInMobile` | `false` | Use `fixedRowHeight` for the heights                           |
| `keepFixedWidthInMobile`  | `false` | Use `fixedColWidth` for the widths                             |
| `keepOrderInMobile`       | `true`  | Stack the items in grid order instead of DOM order             |

## Different layouts per screen size

The grid does not reflow items into fewer columns by itself (upstream #229). A reliable approach is to keep a layout per breakpoint, with the same item ids, and switch both the options and the items:

```typescript
private readonly breakpoints = inject(BreakpointObserver); // @angular/cdk/layout

layouts: Record<'wide' | 'narrow', GridsterItemConfig[]> = {
  wide: [
    { id: 'sales', x: 0, y: 0, cols: 4, rows: 2 },
    { id: 'orders', x: 4, y: 0, cols: 2, rows: 2 }
  ],
  narrow: [
    { id: 'sales', x: 0, y: 0, cols: 2, rows: 2 },
    { id: 'orders', x: 0, y: 2, cols: 2, rows: 2 }
  ]
};

dashboard = this.layouts.wide;
options: GridsterConfig = { minCols: 6, maxCols: 6 };

constructor() {
  this.breakpoints.observe('(max-width: 1024px)').subscribe(({ matches }) => {
    this.dashboard = matches ? this.layouts.narrow : this.layouts.wide;
    this.options = { ...this.options, minCols: matches ? 2 : 6, maxCols: matches ? 2 : 6 };
  });
}
```

Save each layout separately (see [Saving and Restoring Layouts](Saving-and-Restoring-Layouts)).

## Browser zoom and CSS scale

Browser zoom needs nothing: the pointer and the grid are measured in the same CSS pixels.

When the grid is inside an element scaled with `transform: scale()`, the CSS `zoom` property or a pan and zoom library, the pointer moves in screen pixels while the grid keeps its own, so dragged and resized items do not follow the pointer and empty-cell events land on the wrong cell. Set `scale` to the same factor:

```typescript
// the grid is inside <div style="transform: scale(0.5)">
options: GridsterConfig = { scale: 0.5 };
```

`scale` applies to dragging, resizing, auto-scroll and empty-cell clicks, drags and drops. When the factor changes, for example with a zoom library, pass a new `options` object with the new value.
