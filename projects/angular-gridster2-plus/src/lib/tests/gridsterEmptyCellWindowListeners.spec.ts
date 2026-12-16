import { DirTypes } from '../gridsterConfig';
import { GridsterEmptyCell } from '../gridsterEmptyCell';
import { GridsterItemConfig } from '../gridsterItemConfig';

interface ElementMetrics {
  /** bounding rect, in screen pixels */
  rect?: { left: number; top: number; width: number; height: number };
  offsetWidth?: number;
  offsetHeight?: number;
  clientWidth?: number;
  clientHeight?: number;
  clientLeft?: number;
  clientTop?: number;
  scrollLeft?: number;
  scrollTop?: number;
  border?: string;
}

interface Setup {
  emptyCell: GridsterEmptyCell;
  el: HTMLElement;
  gridster: { movingItem: GridsterItemConfig | null; previewStyle: ReturnType<typeof vi.fn> };
  callbacks: {
    emptyCellClickCallback: ReturnType<typeof vi.fn>;
    emptyCellContextMenuCallback: ReturnType<typeof vi.fn>;
    emptyCellDropCallback: ReturnType<typeof vi.fn>;
    emptyCellDragCallback: ReturnType<typeof vi.fn>;
  };
}

const COL = 50;
const ROW = 50;

/** a grid of 50px cells, by default 12 x 12 cells in an element of 600px x 600px at the top left of the screen */
function setup($options: Record<string, unknown> = {}, metrics: ElementMetrics = {}, options: Record<string, unknown> = {}): Setup {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const rect = { left: 0, top: 0, width: 600, height: 600, ...metrics.rect };
  el.getBoundingClientRect = () => ({ ...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height }) as DOMRect;
  const offsetWidth = metrics.offsetWidth ?? rect.width;
  const offsetHeight = metrics.offsetHeight ?? rect.height;
  const values: Record<string, number> = {
    offsetWidth,
    offsetHeight,
    clientWidth: metrics.clientWidth ?? offsetWidth,
    clientHeight: metrics.clientHeight ?? offsetHeight,
    clientLeft: metrics.clientLeft ?? 0,
    clientTop: metrics.clientTop ?? 0,
    scrollLeft: metrics.scrollLeft ?? 0,
    scrollTop: metrics.scrollTop ?? 0
  };
  Object.keys(values).forEach(key => Object.defineProperty(el, key, { configurable: true, value: values[key] }));
  if (metrics.border) {
    el.style.border = metrics.border;
  }

  const all$options = {
    dirType: DirTypes.LTR,
    margin: 10,
    outerMargin: false,
    outerMarginTop: null,
    outerMarginRight: null,
    outerMarginBottom: null,
    outerMarginLeft: null,
    defaultItemCols: 1,
    defaultItemRows: 1,
    minItemCols: 1,
    minItemRows: 1,
    maxItemCols: 100,
    maxItemRows: 100,
    maxCols: 12,
    maxRows: 12,
    emptyCellDragMaxCols: 50,
    emptyCellDragMaxRows: 50,
    enableOccupiedCellDrop: false,
    draggable: { ignoreContentClass: 'gridster-item-content', dragHandleClass: 'drag-handler' },
    ...$options
  };
  const callbacks = {
    emptyCellClickCallback: vi.fn(),
    emptyCellContextMenuCallback: vi.fn(),
    emptyCellDropCallback: vi.fn(),
    emptyCellDragCallback: vi.fn()
  };
  const leftOrTopMargin = (side: 'outerMarginLeft' | 'outerMarginTop'): number =>
    all$options.outerMargin ? ((all$options[side] as number | null) ?? all$options.margin) : 0;
  const gridster = {
    $options: () => all$options,
    options: () => ({ ...callbacks, ...options }),
    el,
    movingItem: null as GridsterItemConfig | null,
    previewStyle: vi.fn(),
    cdRef: { markForCheck: vi.fn() },
    zone: { run: (fn: () => void) => fn(), runOutsideAngular: (fn: () => void) => fn() },
    renderer: { listen: vi.fn(() => vi.fn()) },
    gridRenderer: {
      getLeftMargin: () => leftOrTopMargin('outerMarginLeft'),
      getTopMargin: () => leftOrTopMargin('outerMarginTop')
    },
    curColWidth: COL,
    curRowHeight: ROW,
    pixelsToPositionX: (x: number, round: (n: number) => number) => round(x / COL),
    pixelsToPositionY: (y: number, round: (n: number) => number) => round(y / ROW),
    // the same limits as Gridster.checkGridCollision, the grid has no items
    checkCollision: (item: GridsterItemConfig): boolean =>
      !(
        item.x > -1 &&
        item.y > -1 &&
        item.cols + item.x <= all$options.maxCols &&
        item.rows + item.y <= all$options.maxRows &&
        item.cols >= all$options.minItemCols &&
        item.cols <= all$options.maxItemCols &&
        item.rows >= all$options.minItemRows &&
        item.rows <= all$options.maxItemRows
      )
  };
  return { emptyCell: new GridsterEmptyCell(gridster as never), el, gridster, callbacks };
}

function mouse(type: string, clientX: number, clientY: number, target?: HTMLElement): MouseEvent {
  const event = new MouseEvent(type, { clientX, clientY, buttons: 1, bubbles: true, cancelable: true });
  if (target) {
    Object.defineProperty(event, 'target', { value: target });
    Object.defineProperty(event, 'currentTarget', { value: target });
  }
  return event;
}

/** pointer in the middle of a cell of the default grid */
function at(type: string, col: number, row: number, s: Setup): MouseEvent {
  return mouse(type, col * COL + COL / 2, row * ROW + ROW / 2, s.el);
}

describe('GridsterEmptyCell drag listeners (upstream #948, #420)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('window listeners of a drag', () => {
    /** the listeners the drag added, by event, with the function that removes each */
    function windowListeners(s: Setup): { type: string; options: unknown; remove: ReturnType<typeof vi.fn> }[] {
      const listen = (s.gridster as unknown as { renderer: { listen: ReturnType<typeof vi.fn> } }).renderer.listen;
      return listen.mock.calls
        .map((call, i) => ({ target: call[0], type: call[1] as string, options: call[3], remove: listen.mock.results[i].value }))
        .filter(l => l.target === 'window');
    }

    it('cancels scrolling while dragging, and removes the listeners when the browser cancels the touch', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(at('mousedown', 2, 2, s));
      const listeners = windowListeners(s);
      expect(listeners.find(l => l.type === 'touchmove')!.options).toEqual({ passive: false });
      expect(listeners.map(l => l.type)).toContain('touchcancel');

      s.emptyCell.emptyCellDragCancel();
      expect(listeners.every(l => l.remove.mock.calls.length === 1)).toBe(true);
      expect(s.gridster.movingItem).toBeNull();
      expect(s.callbacks.emptyCellDragCallback).not.toHaveBeenCalled();
    });

    /** a touch event of one finger, at the middle of a cell */
    /** @param others fingers already on the screen */
    function touch(s: Setup, identifier: number, col: number, row: number, ended = false, others: Touch[] = []): TouchEvent {
      const point = { identifier, clientX: col * COL + COL / 2, clientY: row * ROW + ROW / 2 };
      return {
        cancelable: true,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
        target: s.el,
        currentTarget: s.el,
        touches: ended ? others : [...others, point],
        changedTouches: [point]
      } as unknown as TouchEvent;
    }

    it('ends a touch drag only when its own finger lifts', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(touch(s, 1, 2, 2) as unknown as MouseEvent);
      // a second finger comes and goes
      s.emptyCell.emptyCellMouseDown(touch(s, 2, 6, 6, false, [{ identifier: 1, clientX: 125, clientY: 125 } as Touch]) as unknown as MouseEvent);
      s.emptyCell.emptyCellTouchEnd(touch(s, 2, 6, 6, true, [{ identifier: 1, clientX: 125, clientY: 125 } as Touch]));
      s.emptyCell.emptyCellTouchCancel(touch(s, 2, 6, 6, true, [{ identifier: 1, clientX: 125, clientY: 125 } as Touch]));
      expect(s.callbacks.emptyCellDragCallback).not.toHaveBeenCalled();

      s.emptyCell.emptyCellTouchEnd(touch(s, 1, 3, 2, true));
      expect(s.callbacks.emptyCellDragCallback).toHaveBeenCalledTimes(1);
      expect(s.callbacks.emptyCellDragCallback.mock.calls[0][1]).toMatchObject({ x: 2, y: 2, cols: 2, rows: 1 });
    });

    it('starts a touch drag at the finger that touched, not one already on the screen', () => {
      const s = setup();
      const event = touch(s, 2, 4, 4);
      Object.assign(event, { touches: [{ identifier: 1, clientX: 25, clientY: 25 }, ...Array.from(event.changedTouches)] });
      s.emptyCell.emptyCellMouseDown(event as unknown as MouseEvent);
      expect(s.emptyCell.initialItem).toMatchObject({ x: 4, y: 4 });
    });

    it('starts a new touch drag when the finger of the last one is not on the screen anymore', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(touch(s, 1, 2, 2) as unknown as MouseEvent);
      // its touchend never reached the window
      s.emptyCell.emptyCellMouseDown(touch(s, 2, 6, 6) as unknown as MouseEvent);
      s.emptyCell.emptyCellTouchEnd(touch(s, 2, 7, 6, true));
      expect(s.callbacks.emptyCellDragCallback).toHaveBeenCalledTimes(1);
      expect(s.callbacks.emptyCellDragCallback.mock.calls[0][1]).toMatchObject({ x: 6, y: 6, cols: 2 });
    });

    it('keeps a mouse drag when another button is pressed', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(at('mousedown', 2, 2, s));
      const other = new MouseEvent('mousedown', { clientX: 300, clientY: 300, buttons: 3, bubbles: true, cancelable: true });
      Object.defineProperty(other, 'target', { value: s.el });
      Object.defineProperty(other, 'currentTarget', { value: s.el });
      s.emptyCell.emptyCellMouseDown(other);
      s.emptyCell.emptyCellMouseUp(at('mouseup', 3, 2, s));
      expect(s.callbacks.emptyCellDragCallback.mock.calls[0][1]).toMatchObject({ x: 2, y: 2, cols: 2 });
    });

    it('does not let the mouse move, end or restart a touch drag', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(touch(s, 1, 2, 2) as unknown as MouseEvent);
      s.emptyCell.emptyCellMouseMove(at('mousemove', 8, 8, s));
      s.emptyCell.emptyCellMouseUp(at('mouseup', 8, 8, s));
      expect(s.callbacks.emptyCellDragCallback).not.toHaveBeenCalled();
      s.emptyCell.emptyCellMouseDown(at('mousedown', 6, 6, s));
      s.emptyCell.emptyCellTouchEnd(touch(s, 1, 2, 2, true));
      expect(s.callbacks.emptyCellDragCallback.mock.calls[0][1]).toMatchObject({ x: 2, y: 2 });
    });

    it('does not start a second drag for a second finger', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(touch(s, 1, 2, 2) as unknown as MouseEvent);
      s.emptyCell.emptyCellMouseDown(touch(s, 2, 6, 6, false, [{ identifier: 1, clientX: 125, clientY: 125 } as Touch]) as unknown as MouseEvent);
      expect(windowListeners(s).filter(l => l.type === 'touchmove')).toHaveLength(1);

      s.emptyCell.emptyCellTouchEnd(touch(s, 1, 3, 2, true));
      expect(s.callbacks.emptyCellDragCallback).toHaveBeenCalledTimes(1);
      expect(windowListeners(s).every(l => l.remove.mock.calls.length === 1)).toBe(true);
    });

    it('starts a new drag on a mouse press after a release the window did not get', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(at('mousedown', 2, 2, s));
      const first = windowListeners(s);
      s.emptyCell.emptyCellMouseDown(at('mousedown', 6, 6, s));
      expect(first.every(l => l.remove.mock.calls.length === 1)).toBe(true);

      s.emptyCell.emptyCellMouseUp(at('mouseup', 7, 6, s));
      expect(s.callbacks.emptyCellDragCallback).toHaveBeenCalledTimes(1);
      expect(s.callbacks.emptyCellDragCallback.mock.calls[0][1]).toMatchObject({ x: 6, y: 6, cols: 2, rows: 1 });
    });

    it('cancels the drag when the window loses focus', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(at('mousedown', 2, 2, s));
      expect(windowListeners(s).map(l => l.type)).toContain('blur');
    });

    it('removes the listeners when the grid is destroyed during a drag', () => {
      const s = setup();
      s.emptyCell.emptyCellMouseDown(at('mousedown', 2, 2, s));
      const listeners = windowListeners(s);
      s.emptyCell.destroy();
      expect(listeners.every(l => l.remove.mock.calls.length === 1)).toBe(true);
    });
  });
});
