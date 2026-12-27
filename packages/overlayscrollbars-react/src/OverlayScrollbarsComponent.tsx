// keep React in the scope to not break users which aren't using react-jsx runtime (react pre v17)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import React, {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useImperativeHandle,
} from 'react';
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
  const scrollRef = useRef<{ target: HTMLElement; left: number; top: number } | null>(null);
  const componentEvents = useMemo<EventListeners>(() => {
    const { initialized, ...otherEvents } = events || {};
    const restoreScroll = (instance: OverlayScrollbars) => {
      const scroll = scrollRef.current;
      scrollRef.current = null;

      // The host may not be scrollable. Restore on the viewport before notifying listeners.
      if (scroll) {
        const { target, scrollOffsetElement } = instance.elements();
        if (target === scroll.target) {
          scrollOffsetElement.scrollLeft = scroll.left;
          scrollOffsetElement.scrollTop = scroll.top;
        }
      }
    };
    return { ...otherEvents, initialized: [restoreScroll].concat(initialized || []) };
  }, [events]);
  const [initialize, osInstance] = useOverlayScrollbars({
    options,
    events: componentEvents,
    defer,
  });

  useIsomorphicLayoutEffect(() => {
    const scroll = scrollRef.current;

    if (scroll && scroll.target === elementRef.current) {
      // Let users keep scrolling while initialization is deferred. If the host
      // accepts the position, initialization will pick up its latest offset.
      const { target, left, top } = scroll;
      target.setAttribute('data-overlayscrollbars-initialize', '');
      target.scrollTo?.({ left, top, behavior: 'instant' });
      if (target.scrollLeft === left && target.scrollTop === top) {
        scrollRef.current = null;
      }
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
