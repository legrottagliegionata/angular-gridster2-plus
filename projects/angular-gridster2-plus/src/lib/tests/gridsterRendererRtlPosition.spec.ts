import { signal } from '@angular/core';

import { GridsterRenderer } from '../gridsterRenderer';

// with useTransformPositioning: false, RTL items and grid lines were placed with a negative left from the left
// edge instead of from the right edge, past the right outer margin
describe('GridsterRenderer RTL with left/top positioning', () => {
  function create(dirType: 'ltr' | 'rtl') {
    const gridster = {
      $options: signal({
        dirType,
        useTransformPositioning: false,
        outerMargin: true,
        margin: 10,
        outerMarginLeft: 5,
        outerMarginRight: 20,
        outerMarginTop: null
      })
    };
    return new GridsterRenderer(gridster as never);
  }

  function position(dirType: 'ltr' | 'rtl'): Record<string, string> {
    const styles: Record<string, string> = {};
    create(dirType).setCellPosition(
      { setStyle: (_el: unknown, name: string, value: string) => (styles[name] = value) } as never,
      {} as never,
      110,
      220
    );
    return styles;
  }

  it('measures RTL items from the right edge, past the right outer margin', () => {
    expect(position('rtl')).toEqual({ right: '130px', left: '', top: '230px' });
  });

  it('measures LTR items from the left edge', () => {
    expect(position('ltr')).toEqual({ left: '115px', right: '', top: '230px' });
  });

  it('places RTL grid lines from the right edge', () => {
    expect(create('rtl').getLeftPosition(110)).toEqual({ right: '130px' });
    expect(create('ltr').getLeftPosition(110)).toEqual({ left: '115px' });
  });
});
