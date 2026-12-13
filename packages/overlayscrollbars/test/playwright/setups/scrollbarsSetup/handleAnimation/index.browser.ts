import '~/index.scss';
import './index.scss';
import './handleEnvironment';
import { setTestResult, timeout } from '@~local/browser-testing';
import should from 'should';
import { OverlayScrollbars } from '~/overlayscrollbars';
import { hasClass } from '~/support';
import type { ScrollbarsHandleAnimationInfo } from '~/options';

const stage = document.querySelector('#stage')!;
const startBtn = document.querySelector('#start');
const withScrollTimeline = !hasClass(document.body, 'scrollT');
// longer than the 0.15s transition with which the scrollbars make room for the corner
const scrollbarTransitionWait = 400;

const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
const isWhole = (value: number) => Math.abs(value - Math.round(value)) < 0.01;
const stepsEasing = (trackSize: number, handleSize: number) =>
  `steps(${Math.max(2, Math.round(trackSize - handleSize) + 1)}, jump-none)`;
const rows = (count: number) =>
  Array.from({ length: count }, (_, i) => `<div class="row">row ${i + 1}</div>`).join('');

const createHost = (scaled = false, hostClass = '') => {
  const host = document.createElement('div');
  host.className = `host ${hostClass}`;
  host.innerHTML = rows(37);
  const container = scaled ? document.createElement('div') : host;
  if (scaled) {
    container.className = 'scaled';
    container.append(host);
  }
  stage.append(container);
  return { host, remove: () => container.remove() };
};

const createRecorder = () => {
  const calls: ScrollbarsHandleAnimationInfo[] = [];
  const handleAnimation = (info: ScrollbarsHandleAnimationInfo) => {
    calls.push(info);
    return { easing: stepsEasing(info.trackSize, info.handleSize) };
  };
  const lastCall = (isHorizontal: boolean) => {
    const axisCalls = calls.filter((call) => call.isHorizontal === isHorizontal);
    return axisCalls[axisCalls.length - 1];
  };
  return { calls, handleAnimation, lastCall };
};

const getVertical = (instance: OverlayScrollbars) => {
  const { track, handle } = instance.elements().scrollbarVertical;
  const animation = handle
    .getAnimations()
    .find((anim) => anim.timeline?.constructor.name === 'ScrollTimeline');
  return {
    track,
    handle,
    trackLength: track.getBoundingClientRect().height,
    handleLength: handle.getBoundingClientRect().height,
    animation,
    easing: animation?.effect?.getTiming().easing,
  };
};

// the scroll-timeline animation OverlayScrollbars creates, as opposed to CSS animations and transitions
const getScriptAnimations = (handle: HTMLElement) =>
  handle
    .getAnimations()
    .filter((anim) => !(anim instanceof CSSAnimation) && !(anim instanceof CSSTransition));

const testDefault = async () => {
  const { host, remove } = createHost();
  const instance = OverlayScrollbars(host, {});
  await nextFrame();

  const { animation, easing } = getVertical(instance);
  if (withScrollTimeline) {
    should.equal(easing, 'linear', 'Without the option the handle animation easing is linear.');
  } else {
    should.equal(animation, undefined, 'Without ScrollTimeline there is no handle animation.');
  }

  instance.destroy();
  remove();
};

const testOption = async () => {
  const { host, remove } = createHost();
  const { handleAnimation, lastCall } = createRecorder();
  const instance = OverlayScrollbars(host, { scrollbars: { handleAnimation } });
  await nextFrame();

  const vertical = getVertical(instance);
  const verticalCall = lastCall(false);
  should.ok(verticalCall && lastCall(true), 'handleAnimation is called for both scrollbars.');
  should.ok(
    Math.abs(verticalCall.trackSize - vertical.trackLength) < 0.01,
    `trackSize ${verticalCall.trackSize} is the track length ${vertical.trackLength}.`
  );
  should.ok(
    Math.abs(verticalCall.handleSize - vertical.handleLength) < 0.01,
    `handleSize ${verticalCall.handleSize} is the handle length ${vertical.handleLength}.`
  );
  should.equal(
    vertical.easing,
    stepsEasing(vertical.trackLength, vertical.handleLength),
    'The returned easing is applied to the handle animation.'
  );

  const { viewport } = instance.elements();
  const maxScroll = viewport.scrollHeight - viewport.clientHeight;
  for (const scrollTop of [37, 123, 250, maxScroll]) {
    viewport.scrollTop = scrollTop;
    await nextFrame();
    const offset =
      vertical.handle.getBoundingClientRect().top - vertical.track.getBoundingClientRect().top;
    should.ok(
      isWhole(offset),
      `Handle offset ${offset} at scrollTop ${scrollTop} is a whole pixel.`
    );
  }

  instance.destroy();
  remove();
};

const testContentGrows = async () => {
  const { host, remove } = createHost();
  const { handleAnimation, lastCall } = createRecorder();
  const instance = OverlayScrollbars(host, { scrollbars: { handleAnimation } });
  await nextFrame();
  const handleLengthBefore = getVertical(instance).handleLength;

  instance.elements().content.insertAdjacentHTML('beforeend', rows(23));
  instance.update();
  await nextFrame();

  const vertical = getVertical(instance);
  should.ok(vertical.handleLength < handleLengthBefore, 'The handle got shorter.');
  should.ok(
    Math.abs(lastCall(false).handleSize - vertical.handleLength) < 0.01,
    'handleAnimation is called again with the new handle length.'
  );
  should.equal(
    vertical.easing,
    stepsEasing(vertical.trackLength, vertical.handleLength),
    'The easing follows the new handle length.'
  );

  instance.destroy();
  remove();
};

const testCornerAppears = async () => {
  const { host, remove } = createHost();
  const { handleAnimation, lastCall } = createRecorder();
  const instance = OverlayScrollbars(host, { scrollbars: { handleAnimation } });
  await nextFrame();
  const trackLengthBefore = getVertical(instance).trackLength;

  instance.elements().content.insertAdjacentHTML('beforeend', '<div class="wide"></div>');
  instance.update();
  await timeout(scrollbarTransitionWait);

  const vertical = getVertical(instance);
  should.ok(
    vertical.trackLength < trackLengthBefore,
    'The corner made the vertical track shorter.'
  );
  should.ok(
    Math.abs(lastCall(false).trackSize - vertical.trackLength) < 0.01,
    `handleAnimation is called again after the transition with the final track length (${lastCall(false).trackSize} vs ${vertical.trackLength}).`
  );
  should.equal(
    vertical.easing,
    stepsEasing(vertical.trackLength, vertical.handleLength),
    'The easing follows the final track length.'
  );

  instance.destroy();
  remove();
};

const testScaledAncestor = async () => {
  const { host, remove } = createHost(true);
  const { handleAnimation, lastCall } = createRecorder();
  const instance = OverlayScrollbars(host, { scrollbars: { handleAnimation } });
  await nextFrame();

  const vertical = getVertical(instance);
  const verticalCall = lastCall(false);
  should.ok(
    Math.abs(verticalCall.trackSize - vertical.track.offsetHeight) < 0.5,
    `trackSize ${verticalCall.trackSize} is the unscaled track length ${vertical.track.offsetHeight}, not the rendered ${vertical.trackLength}.`
  );
  should.ok(
    Math.abs(verticalCall.handleSize - vertical.handle.offsetHeight) < 0.5,
    `handleSize ${verticalCall.handleSize} is the unscaled handle length ${vertical.handle.offsetHeight}.`
  );
  should.equal(
    vertical.easing,
    stepsEasing(vertical.track.offsetHeight, vertical.handle.offsetHeight),
    'The easing uses the unscaled sizes.'
  );

  instance.destroy();
  remove();
};

const testOptionsAtRuntime = async () => {
  const { host, remove } = createHost();
  const { handleAnimation } = createRecorder();
  const instance = OverlayScrollbars(host, {});
  await nextFrame();

  instance.options({ scrollbars: { handleAnimation } });
  await nextFrame();
  let vertical = getVertical(instance);
  should.equal(
    vertical.easing,
    stepsEasing(vertical.trackLength, vertical.handleLength),
    'Setting the option at runtime applies the easing.'
  );

  instance.options({ scrollbars: { handleAnimation: null } });
  await nextFrame();
  vertical = getVertical(instance);
  should.equal(vertical.easing, 'linear', 'Resetting the option restores the linear easing.');

  instance.destroy();
  remove();
};

const testCssPositionsHandles = async () => {
  if (!CSS.supports('timeline-scope', '--a')) {
    return;
  }

  const reference = createHost();
  const cssHost = createHost(false, 'css-handle');
  const referenceInstance = OverlayScrollbars(reference.host, {});
  const instance = OverlayScrollbars(cssHost.host, { scrollbars: { handleAnimation: false } });
  await nextFrame();

  const { scrollbarHorizontal, scrollbarVertical } = instance.elements();
  should.equal(
    getScriptAnimations(scrollbarHorizontal.handle).length +
      getScriptAnimations(scrollbarVertical.handle).length,
    0,
    'With false OverlayScrollbars creates no handle animations.'
  );

  const verticalOffset = (osInstance: OverlayScrollbars) => {
    const { track, handle } = osInstance.elements().scrollbarVertical;
    return handle.getBoundingClientRect().top - track.getBoundingClientRect().top;
  };
  const { viewport } = instance.elements();
  for (const scrollTop of [37, 123, 250, viewport.scrollHeight - viewport.clientHeight]) {
    viewport.scrollTop = scrollTop;
    referenceInstance.elements().viewport.scrollTop = scrollTop;
    await nextFrame();
    const cssOffset = verticalOffset(instance);
    const defaultOffset = verticalOffset(referenceInstance);
    should.ok(
      Math.abs(cssOffset - defaultOffset) < 0.01,
      `The README CSS places the handle like the default animation at scrollTop ${scrollTop} (${cssOffset} vs ${defaultOffset}).`
    );
  }

  instance.options({ scrollbars: { handleAnimation: null } });
  await nextFrame();
  should.equal(
    getScriptAnimations(scrollbarVertical.handle).length,
    1,
    'Changing false to null restores the animation of OverlayScrollbars.'
  );

  instance.options({ scrollbars: { handleAnimation: false } });
  await nextFrame();
  should.equal(
    getScriptAnimations(scrollbarVertical.handle).length,
    0,
    'Changing null to false removes the animation again.'
  );

  instance.destroy();
  referenceInstance.destroy();
  cssHost.remove();
  reference.remove();
};

const testWithoutScrollTimeline = async () => {
  const { host, remove } = createHost();
  const { calls, handleAnimation } = createRecorder();
  const instance = OverlayScrollbars(host, { scrollbars: { handleAnimation } });
  await nextFrame();

  instance.elements().content.insertAdjacentHTML('beforeend', rows(23));
  instance.update();
  await nextFrame();

  should.equal(calls.length, 0, 'Without ScrollTimeline handleAnimation is never called.');

  instance.options({ scrollbars: { handleAnimation: false } });
  await nextFrame();
  should.equal(
    getScriptAnimations(instance.elements().scrollbarVertical.handle).length,
    0,
    'Without ScrollTimeline false creates no animation either.'
  );

  instance.destroy();
  remove();
};

startBtn?.addEventListener('click', async () => {
  setTestResult(null);

  try {
    await testDefault();

    if (withScrollTimeline) {
      await testOption();
      await testContentGrows();
      await testCornerAppears();
      await testScaledAncestor();
      await testOptionsAtRuntime();
      await testCssPositionsHandles();
    } else {
      await testWithoutScrollTimeline();
    }

    setTestResult(true);
  } catch (e: any) {
    setTestResult(false);

    console.error(e.message, {
      expected: e.expected,
      actual: e.actual,
      operator: e.operator,
    });

    throw e;
  }
});
