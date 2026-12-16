import { Gridster } from './gridster';
import { DirTypes } from './gridsterConfig';

export class GridsterUtils {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static merge(obj1: any, obj2: any, properties: any): any {
    for (const p in obj2) {
      if (obj2[p] !== void 0 && properties.hasOwnProperty(p)) {
        if (typeof obj2[p] === 'object') {
          // create an empty object for the property if obj1 does not already have one.
          if (!(p in obj1)) {
            obj1[p] = {};
          }
          obj1[p] = GridsterUtils.merge(obj1[p], obj2[p], properties[p]);
        } else {
          obj1[p] = obj2[p];
        }
      }
    }

    return obj1;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static checkTouchEvent(e: any): void {
    if (e.clientX === undefined && e.touches) {
      if (e.touches && e.touches.length) {
        e.clientX = e.touches[0].clientX;
        e.clientY = e.touches[0].clientY;
      } else if (e.changedTouches && e.changedTouches.length) {
        e.clientX = e.changedTouches[0].clientX;
        e.clientY = e.changedTouches[0].clientY;
      }
    }
  }

  static checkContentClassForEvent(gridster: Gridster, e: MouseEvent): boolean {
    const $options = gridster.$options();
    if ($options.draggable.ignoreContent) {
      if (
        !GridsterUtils.checkDragHandleClass(
          e.target as HTMLElement,
          e.currentTarget as HTMLElement,
          $options.draggable.dragHandleClass,
          $options.draggable.ignoreContentClass
        )
      ) {
        return true;
      }
    } else {
      if (GridsterUtils.checkContentClass(e.target as HTMLElement, e.currentTarget as HTMLElement, $options.draggable.ignoreContentClass)) {
        return true;
      }
    }
    return false;
  }

  static checkContentClassForEmptyCellClickEvent(gridster: Gridster, e: MouseEvent): boolean {
    const $options = gridster.$options();
    return (
      GridsterUtils.checkContentClass(e.target as HTMLElement, e.currentTarget as HTMLElement, $options.draggable.ignoreContentClass) ||
      GridsterUtils.checkContentClass(e.target as HTMLElement, e.currentTarget as HTMLElement, $options.draggable.dragHandleClass)
    );
  }

  static checkDragHandleClass(target: HTMLElement, current: HTMLElement, dragHandleClass: string, ignoreContentClass: string): boolean {
    if (!target || target === current) {
      return false;
    }
    if (target.hasAttribute('class')) {
      const classnames = target.getAttribute('class')!.split(' ');
      if (classnames.indexOf(dragHandleClass) > -1) {
        return true;
      }
      if (classnames.indexOf(ignoreContentClass) > -1) {
        return false;
      }
    }
    return GridsterUtils.checkDragHandleClass(target.parentNode as HTMLElement, current, dragHandleClass, ignoreContentClass);
  }

  static checkContentClass(target: HTMLElement, current: HTMLElement, contentClass: string): boolean {
    if (!target || target === current) {
      return false;
    }
    if (target.hasAttribute('class') && target.getAttribute('class')!.split(' ').indexOf(contentClass) > -1) {
      return true;
    } else {
      return GridsterUtils.checkContentClass(target.parentNode as HTMLElement, current, contentClass);
    }
  }

  static compareItems(a: { x: number; y: number }, b: { x: number; y: number }): number {
    if (a.y > b.y) {
      return -1;
    } else if (a.y < b.y) {
      return 1;
    } else if (a.x > b.x) {
      return -1;
    } else {
      return 1;
    }
  }

  /**
   * Calls back when the grid, one of its ancestors or the page scrolls. Scroll events do not bubble: the
   * listener captures them on the document (upstream #735).
   */
  static listenToScroll(el: Element, callback: () => void): () => void {
    const listener = (e: Event): void => {
      const target = e.target;
      if (target === document || target === window || (target instanceof Node && target.contains(el))) {
        callback();
      }
    };
    document.addEventListener('scroll', listener, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', listener, { capture: true });
  }

  /**
   * The scroll position of the grid and its position on screen, in the grid's own pixels, as the offsets
   * drag and resize add to the pointer. RTL positions grow to the left, where scrollLeft goes negative: the
   * horizontal scroll and the screen position are mirrored like the pointer. The screen position follows a
   * scroll of the page or of an ancestor.
   */
  static pointerOffsets(gridster: Gridster): { left: number; top: number } {
    const el = gridster.el;
    const $options = gridster.$options();
    const scale = $options.scale || 1;
    const rect = el.getBoundingClientRect();
    const rtl = $options.dirType === DirTypes.RTL;
    return {
      left: rtl ? -el.scrollLeft + rect.right / scale : el.scrollLeft - rect.left / scale,
      top: el.scrollTop - rect.top / scale
    };
  }
}
