import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { Gridster } from '../gridster';
import { GridsterConfig, GridType } from '../gridsterConfig';
import { GridsterItem } from '../gridsterItem';
import { GridsterItemConfig } from '../gridsterItemConfig';

@Component({
  template: `<gridster [options]="options">
    @for (item of dashboard; track item) {
      <gridster-item [item]="item" />
    }
  </gridster>`,
  imports: [Gridster, GridsterItem]
})
class SwapHost {
  options: GridsterConfig = {
    gridType: GridType.Fixed,
    fixedColWidth: 100,
    fixedRowHeight: 100,
    margin: 0,
    outerMargin: false,
    mobileBreakpoint: 0,
    minCols: 6,
    maxCols: 6,
    minRows: 6,
    maxRows: 8,
    pushItems: false,
    swap: true,
    draggable: { enabled: true }
  };
  dashboard: GridsterItemConfig[] = [
    { id: 'dragged', x: 0, y: 5, cols: 2, rows: 1 },
    { id: 'first', x: 4, y: 3, cols: 1, rows: 2 },
    { id: 'second', x: 3, y: 4, cols: 1, rows: 2 }
  ];
}

function overlaps(a: GridsterItemConfig, b: GridsterItemConfig): boolean {
  return a.x < b.x + b.cols && a.x + a.cols > b.x && a.y < b.y + b.rows && a.y + a.rows > b.y;
}

describe('GridsterSwap', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
      imports: [SwapHost]
    }).compileComponents();
  });

  // upstream #484, #514: a second swap in the same drag forgot the first swapped item,
  // which stayed at its new position on screen while the layout kept the old one, under the dragged item
  it('does not leave an earlier swapped item behind when the dragged item swaps again', async () => {
    const fixture = TestBed.createComponent(SwapHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const gridster = fixture.debugElement.query(By.directive(Gridster)).componentInstance as Gridster;
    gridster.calculateLayout();
    const dragged = gridster.grid.find(item => item.item()['id'] === 'dragged')!;

    dragged.drag.dragStart(new MouseEvent('mousedown'));
    // over "first" (swap), then one row down over "second" while "first" cannot go back
    for (const [x, y] of [
      [3, 3],
      [3, 4]
    ]) {
      dragged.drag.left = x * 100;
      dragged.drag.top = y * 100;
      dragged.drag.calculateItemPosition();
    }
    dragged.drag.dragStop(new MouseEvent('mouseup'));

    for (const item of gridster.grid) {
      expect(item.item()).toMatchObject({ x: item.$item().x, y: item.$item().y });
    }
    const layout = gridster.grid.map(item => item.item());
    expect(layout.filter((item, i) => layout.some((other, j) => i !== j && overlaps(item, other)))).toEqual([]);
  });
});

@Component({
  imports: [Gridster, GridsterItem],
  template: `<gridster [options]="options">
    @for (item of items; track item) {
      <gridster-item [item]="item" />
    }
  </gridster>`
})
class SizedSwapGrid {
  options: GridsterConfig = {
    gridType: GridType.Fixed,
    fixedColWidth: 100,
    fixedRowHeight: 100,
    margin: 0,
    mobileBreakpoint: 0,
    minCols: 3,
    maxCols: 3,
    minRows: 4,
    maxRows: 4,
    pushItems: false,
    swap: true,
    draggable: { enabled: true }
  };
  items: GridsterItemConfig[];
}

function tile(x: number, y: number, cols = 1, rows = 1): GridsterItemConfig {
  return { x, y, cols, rows };
}

/** drags an item through the cells of the path, by the top left corner of the item, and drops it */
function drag(items: GridsterItemConfig[], index: number, path: [number, number][], options: GridsterConfig = {}): void {
  const fixture = TestBed.createComponent(SizedSwapGrid);
  fixture.componentInstance.items = items;
  Object.assign(fixture.componentInstance.options, options);
  fixture.detectChanges();
  const grid: Gridster = fixture.debugElement.query(By.directive(Gridster)).componentInstance;
  grid.api.calculateLayout();
  const target = grid.grid[index];
  const from = { clientX: target.left + 10, clientY: target.top + 10 };
  target.el.dispatchEvent(new MouseEvent('mousedown', from));
  document.dispatchEvent(new MouseEvent('mousemove', from));
  try {
    for (const [x, y] of path) {
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: x * grid.curColWidth + 10, clientY: y * grid.curRowHeight + 10 }));
    }
  } finally {
    document.dispatchEvent(new MouseEvent('mouseup'));
  }
  for (const item of grid.grid) {
    expect(item.$item()).toMatchObject(item.item());
    expect(grid.findItemWithItem(item.$item())).toBe(false);
  }
}

describe('GridsterSwap between items of different sizes (upstream #882)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()], imports: [SizedSwapGrid] });
  });

  it('swaps items of the same size', () => {
    const items = [tile(0, 0), tile(1, 0)];
    drag(items, 0, [[1, 0]]);
    expect(items.map(i => [i.x, i.y])).toEqual([
      [1, 0],
      [0, 0]
    ]);
  });

  it('swaps a tall item dragged one row down over a short one, as soon as it fits (#882)', () => {
    const items = [tile(0, 0, 1, 2), tile(0, 2)];
    drag(items, 0, [[0, 1]]);
    expect(items.map(i => i.y)).toEqual([1, 0]);
  });

  it('swaps a wide item dragged one column right over a narrow one (#882)', () => {
    const items = [tile(0, 0, 2, 1), tile(2, 0)];
    drag(items, 0, [[1, 0]]);
    expect(items.map(i => i.x)).toEqual([1, 0]);
  });

  it('drops an item on the free cell it is dragged to after passing over another', () => {
    const items = [tile(0, 0), tile(1, 0)];
    drag(items, 0, [
      [1, 0],
      [2, 0]
    ]);
    expect(items.map(i => [i.x, i.y])).toEqual([
      [2, 0],
      [1, 0]
    ]);
  });

  it('puts both items back when the tall item is dragged back to its place', () => {
    const items = [tile(0, 0, 1, 2), tile(0, 2)];
    drag(items, 0, [
      [0, 1],
      [0, 0]
    ]);
    expect(items.map(i => i.y)).toEqual([0, 2]);
  });

  it('puts the short item back when the tall item moves on, off it', () => {
    const items = [tile(0, 0, 1, 2), tile(0, 2)];
    drag(items, 0, [
      [0, 1],
      [1, 1]
    ]);
    expect(items.map(i => [i.x, i.y])).toEqual([
      [1, 1],
      [0, 2]
    ]);
  });

  it('does not swap items of the same size that only partly overlap', () => {
    const items = [tile(0, 0, 2, 2), tile(2, 0, 2, 2)];
    drag(items, 0, [[1, 0]], { minCols: 4, maxCols: 4 });
    expect(items.map(i => i.x)).toEqual([0, 2]);
  });

  it('does not swap a tall item that only reaches the edge of a short one', () => {
    // the dragged item covers row 1 of the 3-row item, not its first cell
    const items = [tile(0, 0, 1, 2), tile(0, 2), tile(1, 0, 1, 3)];
    drag(items, 1, [[1, 1]]);
    expect(items.map(i => [i.x, i.y])).toEqual([
      [0, 0],
      [0, 2],
      [1, 0]
    ]);
  });

  it('does not swap when the item it lands on does not fit in the place left', () => {
    // the 2-row item cannot go into the 1-row place of the dragged item, above another item
    const items = [tile(0, 0), tile(1, 0, 1, 2), tile(0, 1)];
    drag(items, 0, [[1, 0]]);
    expect(items.map(i => [i.x, i.y])).toEqual([
      [0, 0],
      [1, 0],
      [0, 1]
    ]);
  });
});
