if (!/^\/(en|ru)(\/|$)/.test(location.pathname)) {
  location.replace('/ru' + location.pathname + location.search + location.hash);
}
