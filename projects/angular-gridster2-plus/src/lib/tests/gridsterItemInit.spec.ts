import { Component, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Gridster } from '../gridster';
import { GridsterConfig } from '../gridsterConfig';
import { GridsterItem } from '../gridsterItem';
import { GridsterItemConfig } from '../gridsterItemConfig';

@Component({
  imports: [Gridster, GridsterItem],
  template: `
    <gridster [options]="options">
      @for (item of items; track item) {
        <gridster-item [item]="item" />
      }
    </gridster>
  `
})
class InitHost {
  options: GridsterConfig = {};
  items: GridsterItemConfig[] = [];
}

describe('GridsterItem init callbacks', () => {
  let fixture: ComponentFixture<InitHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()], imports: [InitHost] }).compileComponents();
  });

  // upstream #624: the callbacks ran before the width and height of the item were stored
  it('gives the init callbacks the size of the item', async () => {
    const sizes: (number | undefined)[][] = [];
    const record = (_item: GridsterItemConfig, component: GridsterItem): number => sizes.push([component.width, component.height]);

    fixture = TestBed.createComponent(InitHost);
    fixture.componentInstance.options = {
      gridType: 'fixed',
      fixedColWidth: 100,
      fixedRowHeight: 50,
      margin: 10,
      mobileBreakpoint: 0,
      itemInitCallback: record
    };
    fixture.componentInstance.items = [{ x: 0, y: 0, cols: 2, rows: 3, initCallback: record }];
    await fixture.whenStable();
    // adding an item lays out the grid on a timer
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();

    // 2 columns of 110px and 3 rows of 60px, less one margin
    expect(sizes).toEqual([
      [210, 170],
      [210, 170]
    ]);
  });
});
