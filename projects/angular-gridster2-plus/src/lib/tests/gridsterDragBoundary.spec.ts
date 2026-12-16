import { GridsterDraggable } from '../gridsterDraggable';
import { DirTypes } from '../gridsterConfig';

interface DraggableWithPrivate {
  keepInsideGrid(): void;
  gridster: { el: HTMLElement; curColWidth: number; curRowHeight: number };
}

function createDraggable(options: Record<string, unknown> = {}): GridsterDraggable {
  const gridsterEl = document.createElement('div');
  const itemEl = document.createElement('div');
  const removeListener = vi.fn();
  const renderer = {
    addClass: vi.fn(),
    listen: vi.fn(() => removeListener),
    removeClass: vi.fn()
  };
  const item = { cols: 1, rows: 1, x: 0, y: 0 };
  const gridster = {
    $options: () => ({
      dirType: DirTypes.LTR,
      margin: 10,
      outerMarginBottom: null,
      outerMarginLeft: null,
      outerMarginRight: null,
      outerMarginTop: null,
      ...options
    }),
    dragInProgress: false,
    el: gridsterEl,
    options: () => ({
      draggable: {}
    }),
    previewStyle: vi.fn(),
    renderer,
    updateGrid: vi.fn()
  };
  const gridsterItem = {
    $item: () => item,
    isMoving: { set: vi.fn() },
    el: itemEl,
    gridster,
    height: 100,
    item: () => item,
    left: 10,
    renderer,
    top: 20,
    width: 100
  };
  const zone = {
    run: (callback: () => void) => callback(),
    runOutsideAngular: (callback: () => void) => callback()
  };
  const cdRef = {
    markForCheck: vi.fn()
  };

  return new GridsterDraggable(gridsterItem as never, gridster as never, zone as never, cdRef as never);
}

// upstream #854: one fast move could carry the item over the edge, where it stayed stuck
describe('GridsterDraggable', () => {
  describe('boundary control', () => {
    /** a 100x100 item dragged to a position in a grid that shows 500x400 and has 110px cells */
    function dragTo(left: number, top: number, options: Record<string, unknown>): GridsterDraggable {
      const draggable = createDraggable({ enableBoundaryControl: true, gridType: 'fit', maxCols: 20, maxRows: 10, ...options });
      const gridster = (draggable as unknown as DraggableWithPrivate).gridster;
      Object.defineProperty(gridster.el, 'clientWidth', { get: () => 500 });
      Object.defineProperty(gridster.el, 'clientHeight', { get: () => 400 });
      gridster.el.scrollTop = (options['scrollTop'] as number) ?? 0;
      gridster.curColWidth = 110;
      gridster.curRowHeight = 110;
      draggable.dragStart(new MouseEvent('mousedown', { button: 0, clientX: 150, clientY: 150 }));
      draggable.left = left;
      draggable.top = top;

      (draggable as unknown as DraggableWithPrivate).keepInsideGrid();
      return draggable;
    }

    it('keeps the item inside the outer margin however far one move carries it', () => {
      const pastBottomRight = dragTo(5000, 5000, { outerMargin: true });
      expect([pastBottomRight.left, pastBottomRight.top]).toEqual([380, 280]);

      const pastTopLeft = dragTo(-5000, -5000, { outerMargin: true });
      expect([pastTopLeft.left, pastTopLeft.top]).toEqual([0, 0]);
    });

    it('uses the custom outer margins', () => {
      const draggable = dragTo(5000, 5000, { outerMargin: true, outerMarginRight: 50, outerMarginBottom: 0 });

      expect([draggable.left, draggable.top]).toEqual([340, 290]);
    });

    it('lets the item reach the grid edge when there is no outer margin', () => {
      const draggable = dragTo(5000, 5000, { outerMargin: false });

      expect([draggable.left, draggable.top]).toEqual([400, 300]);
    });

    it('lets the item reach the last possible row on the axis the grid scrolls along', () => {
      const draggable = dragTo(5000, 5000, { outerMargin: true, gridType: 'scrollVertical' });

      // 10 rows of 110px end at 1090px; sideways the visible grid is still the limit
      expect([draggable.left, draggable.top]).toEqual([380, 990]);
    });

    it('keeps the item in view on the scroll axis when the grid cannot auto-scroll', () => {
      const sizesItself = dragTo(5000, 5000, { outerMargin: true, gridType: 'fixed', setGridSize: true });
      expect([sizesItself.left, sizesItself.top]).toEqual([380, 280]);

      const scrolled = { outerMargin: true, gridType: 'scrollVertical', disableScrollVertical: true, scrollTop: 200 };
      expect(dragTo(100, 5000, scrolled).top).toBe(480);
      expect(dragTo(100, 0, scrolled).top).toBe(200);
    });

    it('leaves positions inside the grid untouched', () => {
      const draggable = dragTo(123, 45, { outerMargin: true });

      expect([draggable.left, draggable.top]).toEqual([123, 45]);
    });
  });
});
