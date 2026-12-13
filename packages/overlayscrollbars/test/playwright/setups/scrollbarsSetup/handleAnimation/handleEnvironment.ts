{
  const url = new URL(window.location.toString());
  const params = url.searchParams;

  /**
   * scrollT: disable scrollTimeline
   */
  if (params.get('scrollT')) {
    document.body.classList.add('scrollT');
    // @ts-ignore
    window.ScrollTimeline = undefined;
  } else {
    document.getElementById('scrollT')?.addEventListener('click', () => {
      params.set('scrollT', 'true');
      window.location.assign(url.toString());
    });
  }
}
