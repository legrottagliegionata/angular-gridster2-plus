import { signal } from '@angular/core';

import { GridsterRenderer } from '../gridsterRenderer';

describe('GridsterRenderer', () => {
  describe('mobile order (upstream #924)', () => {
    function order(keepOrderInMobile: boolean, mobile: boolean, maxCols = 6): string | undefined {
      const styles: Record<string, string> = {};
      const gridster = {
        $options: signal({ keepOrderInMobile, maxCols, margin: 10, dirType: 'ltr', useTransformPositioning: true, outerMargin: false }),
        mobile,
        columns: 6,
        curColWidth: 100,
        curRowHeight: 100,
        curWidth: 600
      };
      const renderer = new GridsterRenderer(gridster as never);
      renderer.updateItem({} as never, { x: 2, y: 3, cols: 1, rows: 1 }, {
        setStyle: (_el: unknown, name: string, value: string) => (styles[name] = value)
      } as never);
      return styles['order'];
    }

    it('orders the stacked items row by row with keepOrderInMobile', () => {
      // from 1, after other content inside gridster
      expect(order(true, true)).toBe('21');
    });

    it('keeps a valid order with an unbounded maxCols', () => {
      expect(order(true, true, Infinity)).toBe('30003');
    });

    it('does not touch the order without it, and in the grid layout', () => {
      expect(order(false, true)).toBeUndefined();
      expect(order(true, false)).toBeUndefined();
    });

    it('removes only the order it set, when the grid leaves mobile mode', () => {
      const styles: Record<string, string> = {};
      const gridster = {
        $options: signal({ keepOrderInMobile: true, maxCols: 6, margin: 10, dirType: 'ltr', useTransformPositioning: true, outerMargin: false }),
        mobile: true,
        columns: 6,
        curColWidth: 100,
        curRowHeight: 100,
        curWidth: 600
      };
      const renderer = new GridsterRenderer(gridster as never);
      const dom = { setStyle: (_el: unknown, name: string, value: string) => (styles[name] = value) };
      const el = {} as never;
      renderer.updateItem(el, { x: 2, y: 3, cols: 1, rows: 1 }, dom as never);
      gridster.mobile = false;
      renderer.updateItem(el, { x: 2, y: 3, cols: 1, rows: 1 }, dom as never);

      expect(styles['order']).toBe('');
    });
  });
});

describe('keepOrderInMobile default', () => {
  // the fork has always stacked mobile items in grid order: the option only lets an app turn it off
  it('is on, unlike upstream', async () => {
    const { GridsterConfigService } = await import('../gridsterConfig.constant');
    expect(GridsterConfigService.keepOrderInMobile).toBe(true);
  });
});
