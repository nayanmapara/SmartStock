// Stand-in for the Conversation API until the backend exists. Answers are built
// from the shared store data, matching the wireframes: CH-03 answer with figures,
// CH-04 clarifying question, CH-05 can't answer.
import { PRODUCTS, isLowStock, money, suggestedOrder, supplierOf } from '../../data/store.js';

export const SUGGESTIONS = [
  'What were my top sellers last week?',
  'What should I restock?',
  'How much oat milk do I have?',
  'What is my inventory worth?',
];

const WRITE_WORDS = /\b(delete|remove|change|update|set|add|edit)\b/;

export function answer(question) {
  const q = question.toLowerCase();

  if (WRITE_WORDS.test(q)) {
    return {
      kind: 'refused',
      text: "I can only read your data, so I can't make changes. You can edit stock on the Products page.",
      link: { to: '/products', label: 'Go to Products' },
    };
  }

  if (/\b(top|best|sell(ing|ers)?)\b/.test(q)) {
    const top = [...PRODUCTS].sort((a, b) => b.soldLastWeek - a.soldLastWeek).slice(0, 3);
    return {
      kind: 'answer',
      text: 'Your top sellers last week were:',
      rows: top.map((p) => [p.name, `${p.soldLastWeek} sold`]),
      source: 'Square POS sales, last 7 days',
    };
  }

  if (/restock|reorder|\blow\b|run(ning)? out/.test(q)) {
    const low = PRODUCTS.filter(isLowStock);
    return {
      kind: 'answer',
      text: `${low.length} products are at or below their reorder point:`,
      rows: low.map((p) => [p.name, `${p.stock} left - order ${suggestedOrder(p)} from ${supplierOf(p).name}`]),
      source: 'Current stock and demand forecast',
      link: { to: '/reorder', label: 'Open reorder list' },
    };
  }

  if (/worth|value/.test(q)) {
    const value = PRODUCTS.reduce((sum, p) => sum + p.stock * p.cost, 0);
    return { kind: 'answer', text: `Your stock is worth ${money(value)} at cost.`, source: 'Current stock x unit cost' };
  }

  const matches = PRODUCTS.filter((p) => q.includes(p.name.toLowerCase()));
  if (matches.length === 1) {
    const p = matches[0];
    return {
      kind: 'answer',
      text: `You have ${p.stock} ${p.name} in stock (reorder point ${p.reorderAt}).`,
      source: 'Current stock levels',
    };
  }

  const loose = PRODUCTS.filter((p) =>
    p.name.toLowerCase().split(' ').filter((w) => w.length > 3).some((w) => q.includes(w)),
  );
  if (loose.length > 1) {
    return { kind: 'clarify', text: 'I found more than one product. Which one do you mean?', options: loose.map((p) => p.name) };
  }
  if (loose.length === 1) return answer(`how many ${loose[0].name}`);

  return {
    kind: 'refused',
    text: "Sorry, I can't answer that yet. Try asking about sales, stock levels, value or restocking.",
  };
}
