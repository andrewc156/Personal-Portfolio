# Portfolio site minimization — build report, attempt 1

The header links to Research, Garden, Rising water and CV. Home still exposes all five published editorial section fragments and the conditional Teaching section when entries exist. The site retains its separate About and Research routes, mobile contact shortcuts, full web CV, and compact footer.

Mission now describes Andrew's RiverNets work. About names both degrees, the statistics concentration, research interests, and his interest in PhD programs and REUs. Open science links directly to the site, pipeline and engine. The site repository now has one configured URL. The bottom contact section keeps Andrew's invitation, visible email address, and two labeled profile links.

Recent work shows four citations. Research cards use one shared list on home and the research index. The mobile card thumbnails and repeated topic illustrations take less space. Home, Garden and CV use smaller section or row gaps. The Garden presents every item when scripting is disabled and hides its inoperative filter links.

F30 reveal scripts, styles, markers, stagger rules and Recent work heading pin were removed. The WebKit reload correction, native fragment navigation, keyboard history restoration, and Settings drawer transitions remain. The site shell reads the hero-ready attribute or waits for its document event before calling initSettingsPanel. The hero sets that attribute before dispatching the event, so either module may load first.

Updated the navigation, no-JS content, Settings, focus, reload, and layout-stability regressions. The marker-only reveal suite was retired. The new no-JS tests cover research and source destinations, and the direct-fragment regression includes the former header shortcuts. The independent checker owns the full verification and visual pass. The builder formatted the scoped changes and checked their diff for whitespace errors.

The production no-JS navigation regression follows visible same-origin links from home, compares the discovered routes with the published HTML in dist, and checks local fragment targets. The branded 404 is excluded from the incoming-link requirement. The explorer basin-mask fragment carries display state. Topic pages lead to the Research index via their breadcrumb, and the footer supplies the route to About.
