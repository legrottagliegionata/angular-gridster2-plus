import { signal } from '@angular/core';

import { GridsterRenderer } from '../gridsterRenderer';

describe('GridsterRenderer', () => {
  describe('fixed row height', () => {
    function heights(ignoreMarginInRow: boolean, gridType = 'verticalFixed'): { desktop: string; mobile: string } {
      const result = { desktop: '', mobile: '' };
      for (const mobile of [false, true]) {
        const gridster = {
          $options: signal({
            gridType,
            margin: 20,
            fixedRowHeight: 20,
            fixedColWidth: 50,
            outerMargin: true,
            outerMarginTop: null,
            outerMarginLeft: null,
            keepFixedHeightInMobile: true,
            keepFixedWidthInMobile: false,
            ignoreMarginInRow,
            dirType: 'ltr',
            useTransformPositioning: true
          }),
          mobile,
          curColWidth: 70,
          curRowHeight: ignoreMarginInRow && gridType !== 'horizontalFixed' ? 20 : 40,
          curWidth: 1000
        };
        const renderer = new GridsterRenderer(gridster as never);
        const domRenderer = {
          setStyle: (_el: unknown, name: string, value: string) => name === 'height' && (result[mobile ? 'mobile' : 'desktop'] = value)
        };
        renderer.updateItem({} as never, { x: 0, y: 0, cols: 13, rows: 6 }, domRenderer as never);
      }
      return result;
    }

    it('keeps the same item height in mobile mode with ignoreMarginInRow (upstream #977)', () => {
      expect(heights(true)).toEqual({ desktop: '100px', mobile: '100px' });
    });

    it('keeps the gap in the row height of grid types whose rows are not fixed', () => {
      expect(heights(true, 'horizontalFixed')).toEqual({ desktop: '220px', mobile: '220px' });
    });

    it('keeps the same item height in mobile mode without ignoreMarginInRow (upstream #162)', () => {
      expect(heights(false)).toEqual({ desktop: '220px', mobile: '220px' });
    });
  });
});
