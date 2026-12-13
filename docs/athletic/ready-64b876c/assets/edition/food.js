/* Food quantities keep their real unit: grams per 100 g, or recipe servings. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RitmFood = api;
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  const keys = ['kcal', 'protein', 'fat', 'carbs'];
  const positive = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0;
  function factor(entry) {
    return entry.unit === 'portion' ? positive(entry.quantity) : positive(entry.grams) / 100;
  }
  function totals(entries) {
    return Object.fromEntries(keys.map(key => [key, entries.reduce((sum, entry) => sum + (Number(entry[key]) || 0) * factor(entry), 0)]));
  }
  function recipeNutrition(recipe, foods) {
    const result = Object.fromEntries(keys.map(key => [key, 0]));
    const missing = [];
    for (const [name, amount, unit] of recipe.ing) {
      if (name === 'вода') continue;
      const item = foods[name];
      if (!item) { missing.push(name); continue; }
      const weight = Number(amount) * (unit === 'г' ? 1 : Number(item[1]));
      keys.forEach((key, index) => { result[key] += Number(item[index + 3]) * weight / 100; });
    }
    return {available: missing.length === 0, missing, ...result};
  }
  function normaliseCart(value) {
    const valid = map => Object.fromEntries(Object.entries(map || {}).filter(([, count]) => positive(count)).map(([id, count]) => [id, Number(count)]));
    if (value?.version === 2) return {version: 2, manual: valid(value.manual), menu: valid(value.menu), checked: {...value.checked}, removed: {...value.removed}};
    return {version: 2, manual: valid(value), menu: {}, checked: {}, removed: {}};
  }
  function rebuildCart(value, selection) {
    const cart = normaliseCart(value);
    cart.menu = normaliseCart(selection).manual;
    return cart;
  }
  function addRecipe(value, id, quantity) {
    const cart = normaliseCart(value);
    cart.manual[id] = (cart.manual[id] || 0) + positive(quantity);
    return cart;
  }
  function cartRecipes(value) {
    const cart = normaliseCart(value), result = {...cart.manual};
    for (const [id, quantity] of Object.entries(cart.menu)) result[id] = (result[id] || 0) + quantity;
    return result;
  }
  function ingredients(value, recipes) {
    const cart = normaliseCart(value), output = new Map();
    for (const [id, quantity] of Object.entries(cartRecipes(cart))) {
      const recipe = recipes.find(item => item.id === id);
      if (!recipe) continue;
      for (const [name, amount, unit] of recipe.ing) {
        if (name === 'вода') continue;
        const key = name + '|' + unit;
        const item = output.get(key) || {key, name, unit, quantity: 0, checked: Boolean(cart.checked[key])};
        item.quantity += Number(amount) * quantity;
        output.set(key, item);
      }
    }
    return [...output.values()].filter(item => !cart.removed[item.key]);
  }
  return {factor, totals, recipeNutrition, normaliseCart, rebuildCart, addRecipe, cartRecipes, ingredients};
});
