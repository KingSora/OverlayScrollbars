// keep React in the scope to not break users which aren't using react-jsx runtime (react pre v17)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import React, { forwardRef, useEffect, useLayoutEffect, useRef, useImperativeHandle } from 'react';
import { OverlayScrollbars } from 'overlayscrollbars';
import type { PartialOptions, EventListeners } from 'overlayscrollbars';

import type {
  ComponentPropsWithoutRef,
  ComponentRef,
  ElementType,
  ForwardedRef,
  ReactElement,
} from 'react';
import { useOverlayScrollbars } from './useOverlayScrollbars';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

type OverlayScrollbarsComponentBaseProps<T extends ElementType = 'div'> =
  ComponentPropsWithoutRef<T> & {
    /** Tag of the root element. */
    element?: T;
    /** OverlayScrollbars options. */
    options?: PartialOptions | false | null;
    /** OverlayScrollbars events. */
    events?: EventListeners | false | null;
    /** Whether to defer the initialization to a point in time when the browser is idle. (or to the next frame if `window.requestIdleCallback` is not supported) */
    defer?: boolean | IdleRequestOptions;
  };

export type OverlayScrollbarsComponentProps<T extends ElementType = 'div'> =
  OverlayScrollbarsComponentBaseProps<T> & {
    ref?: ForwardedRef<OverlayScrollbarsComponentRef<T>>;
  };

export interface OverlayScrollbarsComponentRef<T extends ElementType = 'div'> {
  /** Returns the OverlayScrollbars instance or null if not initialized. */
  osInstance(): OverlayScrollbars | null;
  /** Returns the root element. */
  getElement(): ComponentRef<T> | null;
}

const OverlayScrollbarsComponent = <T extends ElementType = 'div'>(
  props: T extends ElementType ? OverlayScrollbarsComponentBaseProps<T> : never,
  ref: ForwardedRef<OverlayScrollbarsComponentRef<T>>
): ReactElement | null => {
  const { element = 'div', options, events, defer, children, ...other } = props;
  const Tag = element;
  const elementRef = useRef<ComponentRef<T>>(null);
  const childrenRef = useRef<HTMLDivElement>(null);
  const [initialize, osInstance] = useOverlayScrollbars({ options, events, defer });
  const scrollRef = useRef<{ target: HTMLElement; left: number; top: number } | null>(null);

  useIsomorphicLayoutEffect(() => {
    const scroll = scrollRef.current;
    scrollRef.current = null;

    if (scroll && scroll.target === elementRef.current) {
      // destroy() removed this attribute. Restore native scrolling before paint so
      // initialization can transfer the host's position to the new viewport.
      scroll.target.setAttribute('data-overlayscrollbars-initialize', '');
      scroll.target.scrollLeft = scroll.left;
      scroll.target.scrollTop = scroll.top;
    }

    return () => {
      // Read the viewport before React hides an Activity. Passive cleanup sees zero offsets.
      const instance = osInstance();
      if (element !== 'body' && OverlayScrollbars.valid(instance)) {
        const { target, scrollOffsetElement } = instance.elements();
        scrollRef.current = {
          target,
          left: scrollOffsetElement.scrollLeft,
          top: scrollOffsetElement.scrollTop,
        };
      }
    };
  }, [element, osInstance]);

  useEffect(() => {
    const { current: elm } = elementRef;
    const { current: contentsElm } = childrenRef;

    /* c8 ignore start */
    if (!elm) {
      return;
    }
    /* c8 ignore end */

    const target = elm as unknown as HTMLElement;

    initialize(
      element === 'body'
        ? {
            target,
            cancel: {
              body: null,
            },
          }
        : {
            target,
            elements: {
              viewport: contentsElm,
              content: contentsElm,
            },
          }
    );

    return () => osInstance()?.destroy();
  }, [initialize, osInstance, element]);

  useImperativeHandle(ref, () => {
    return {
      osInstance,
      getElement: () => elementRef.current,
    };
  }, [osInstance]);

  return (
    <Tag data-overlayscrollbars-initialize="" ref={elementRef} {...other}>
      {element === 'body' ? (
        children
      ) : (
        <div data-overlayscrollbars-contents="" ref={childrenRef}>
          {children}
        </div>
      )}
    </Tag>
  );
};

const OverlayScrollbarsComponentForwardedRef = forwardRef(OverlayScrollbarsComponent) as <
  T extends ElementType = 'div',
>(
  props: OverlayScrollbarsComponentProps<T>
) => ReturnType<typeof OverlayScrollbarsComponent>;

export { OverlayScrollbarsComponentForwardedRef as OverlayScrollbarsComponent };
