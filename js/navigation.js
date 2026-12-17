/**
 * ColorAid — Navegação entre Telas (navigation.js)
 * Roteador de estado independente do DOM, compatível com PWA e WebViews (Capacitor).
 * Evita History API com caminhos absolutos para garantir portabilidade em APK/file://.
 */

export const ROUTES = Object.freeze({
  home: Object.freeze({
    id: 'home',
    title: 'Início',
    navTab: 'home',
    phase: 1,
  }),
  camera: Object.freeze({
    id: 'camera',
    title: 'Câmera ao Vivo',
    navTab: 'camera',
    phase: 2,
  }),
  picker: Object.freeze({
    id: 'picker',
    title: 'Fotografia',
    navTab: 'picker',
    phase: 3,
  }),
  history: Object.freeze({
    id: 'history',
    title: 'Histórico',
    navTab: 'history',
    phase: 5,
  }),
  details: Object.freeze({
    id: 'details',
    title: 'Detalhes da Cor',
    navTab: 'history',
    phase: 4,
  }),
  compare: Object.freeze({
    id: 'compare',
    title: 'Comparar Cores',
    navTab: 'history',
    phase: 5,
  }),
  settings: Object.freeze({
    id: 'settings',
    title: 'Configurações',
    navTab: 'settings',
    phase: 1,
  }),
});

export const DEFAULT_ROUTE = 'home';

export function isValidRoute(routeId) {
  return Boolean(routeId && Object.prototype.hasOwnProperty.call(ROUTES, routeId));
}

export function parseRouteFromHash(hashValue) {
  if (typeof hashValue !== 'string') {
    return DEFAULT_ROUTE;
  }
  const cleaned = hashValue.replace(/^#\/?/, '').split('?')[0].trim();
  return isValidRoute(cleaned) ? cleaned : DEFAULT_ROUTE;
}

/**
 * Cria um controlador de navegação puramente baseado em estado.
 */
export function createRouter(initialRoute = DEFAULT_ROUTE) {
  let currentRoute = isValidRoute(initialRoute) ? initialRoute : DEFAULT_ROUTE;
  const historyStack = [currentRoute];
  const listeners = new Set();

  function notify(previousRoute, params = {}) {
    const routeMeta = ROUTES[currentRoute];
    listeners.forEach((listener) =>
      listener({
        current: currentRoute,
        previous: previousRoute,
        meta: routeMeta,
        params,
      })
    );
  }

  return {
    getCurrentRoute() {
      return currentRoute;
    },

    getPreviousRoute() {
      return historyStack.length > 1 ? historyStack[historyStack.length - 2] : DEFAULT_ROUTE;
    },

    getRouteMeta(routeId = currentRoute) {
      return ROUTES[isValidRoute(routeId) ? routeId : DEFAULT_ROUTE];
    },

    navigate(targetRoute, params = {}) {
      const resolved = isValidRoute(targetRoute) ? targetRoute : DEFAULT_ROUTE;
      if (resolved === currentRoute && Object.keys(params).length === 0) {
        return false;
      }
      const previous = currentRoute;
      if (resolved !== currentRoute) {
        historyStack.push(resolved);
        if (historyStack.length > 20) {
          historyStack.shift();
        }
      }
      currentRoute = resolved;
      notify(previous, params);
      return true;
    },

    goBack(fallbackRoute = DEFAULT_ROUTE) {
      if (historyStack.length > 1) {
        const previous = historyStack.pop();
        currentRoute = historyStack[historyStack.length - 1];
        notify(previous, { fromBack: true });
        return currentRoute;
      }
      const fallback = isValidRoute(fallbackRoute) ? fallbackRoute : DEFAULT_ROUTE;
      if (fallback !== currentRoute) {
        const previous = currentRoute;
        currentRoute = fallback;
        historyStack[0] = fallback;
        notify(previous, { fromBack: true });
      }
      return currentRoute;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const router = createRouter(DEFAULT_ROUTE);

export function initNavigation(initialHash = '') {
  const initial = parseRouteFromHash(initialHash);
  router.navigate(initial);
  return router.getCurrentRoute();
}
