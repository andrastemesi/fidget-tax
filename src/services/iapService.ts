import { TapBundle } from '../types';

// Simple event emitter for purchase events
class SimpleEventEmitter {
  private listeners: { [key: string]: Function[] } = {};

  on(event: string, callback: Function) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  off(event: string, callback: Function) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
  }

  emit(event: string, ...args: any[]) {
    if (!this.listeners[event]) return;
    this.listeners[event].forEach(callback => callback(...args));
  }
}

export const purchaseEvents = new SimpleEventEmitter();

// Product IDs matching the bundles in the shop
export const PRODUCT_IDS = [
  'fidget_tax_100',   // $0.99 - 100 taps
  'fidget_tax_420',   // $4.20 - 420 taps
  'fidget_tax_1000',  // $9.99 - 1000 taps
  'fidget_tax_6969',  // $69.69 - 6969 taps
  'fidget_tax_10000', // $99.99 - 10,000 taps
];

// Bundle configuration
export const TAP_BUNDLES: TapBundle[] = [
  {
    productId: 'fidget_tax_100',
    taps: 100,
    price: '$0.99',
    priceCents: 99,
    title: '🤏 Budget Baller',
    description: 'For the financially responsible',
    badge: '🪙 BEST VALUE',
  },
  {
    productId: 'fidget_tax_420',
    taps: 420,
    price: '$4.20',
    priceCents: 420,
    title: '🍃 Chill Vibes Pack',
    description: 'Elevated experience',
    badge: '😌 VIBES',
  },
  {
    productId: 'fidget_tax_1000',
    taps: 1000,
    price: '$9.99',
    priceCents: 999,
    title: '🎩 Old Money Bundle',
    description: 'Distinguished tier',
    badge: '⭐ MOST POPULAR',
  },
  {
    productId: 'fidget_tax_6969',
    taps: 6969,
    price: '$69.69',
    priceCents: 6969,
    title: '😤 Sigma Grindpack',
    description: 'Hustle coach approves',
    badge: '💪 GYMBRO',
  },
  {
    productId: 'fidget_tax_10000',
    taps: 10000,
    price: '$99.99',
    priceCents: 9999,
    title: '🐋 WHALE CONSIGNMENT',
    description: 'Ultimate indulgence',
    badge: '💎 FOR VISIONARY LEADERS',
  },
];

