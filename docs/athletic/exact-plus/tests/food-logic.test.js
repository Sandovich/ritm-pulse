'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const F = require('../assets/edition/food.js');
const content = fs.readFileSync('content.js', 'utf8');
const recipes = vm.runInNewContext(content + '\nMeals;');
const premium = fs.readFileSync('premium.js', 'utf8');
const dataStart = premium.indexOf('const nutrientFoods=');
const dataEnd = premium.indexOf('\nfunction nutrition(', dataStart);
const foods = vm.runInNewContext(premium.slice(dataStart, dataEnd) + '\nnutrientFoods;');
const close = (got, expected) => assert.ok(Math.abs(got - expected) < 1e-8, `${got} != ${expected}`);
let checks = 0;
function test(name, fn) { fn(); checks++; console.log('PASS ' + name); }

test('label entry changes 150 g to 200 g without rewriting nutrients', () => {
  const row = {grams:150,kcal:90,protein:10,fat:2,carbs:8};
  close(F.totals([row]).kcal, 135);
  close(F.totals([{...row,grams:200}]).kcal, 180);
  close(F.totals([{...row,grams:200}]).protein, 20);
});
test('recipe values use one base serving without invented cooked weight', () => {
  const egg = F.recipeNutrition(recipes.find(r => r.id === 'egg'), foods);
  assert.equal(egg.available, true);
  close(egg.kcal, 150.7); // 30 g bread 75.6 + egg 71.5 + greens 3.6.
  close(egg.protein, 10.312);
  assert.equal(Object.hasOwn(egg, 'grams'), false);
  assert.equal(Object.hasOwn(egg, 'cookedWeight'), false);
  const half = {unit:'portion',quantity:.5,...egg};
  close(F.totals([half]).kcal, 75.35);
  close(F.totals([{...half,quantity:2}]).kcal, 301.4);
});
test('meal subtotal adds all gram and portion records exactly once', () => {
  const egg = F.recipeNutrition(recipes.find(r => r.id === 'egg'), foods);
  const rows = [{grams:150,kcal:90,protein:10,fat:2,carbs:8}, {unit:'portion',quantity:.5,...egg}];
  close(F.totals(rows).kcal, 210.35);
  close(F.totals(rows).protein, 20.156);
  assert.deepEqual(F.totals([]), {kcal:0,protein:0,fat:0,carbs:0});
});
test('all shipped recipes have complete inputs, unknown ingredient is not silently logged', () => {
  assert.equal(recipes.length, 6);
  for (const recipe of recipes) assert.equal(F.recipeNutrition(recipe, foods).available, true, recipe.id);
  const unknown = F.recipeNutrition({ing:[['unknown',100,'г']]}, foods);
  assert.equal(unknown.available, false);
  assert.deepEqual(unknown.missing, ['unknown']);
});
test('rebuilding unchanged menu twice does not double shopping quantities', () => {
  const one = F.rebuildCart(null, {egg:2});
  const two = F.rebuildCart(one, {egg:2});
  assert.deepEqual(two, one);
  const egg = F.ingredients(two, recipes).find(item => item.name === 'яйцо');
  close(egg.quantity, 2);
});
test('menu rebuild replaces its quantities and preserves manually added recipe', () => {
  const manual = F.addRecipe({}, 'salad', 2);
  const first = F.rebuildCart(manual, {egg:1});
  const changed = F.rebuildCart(first, {egg:3});
  assert.deepEqual(F.cartRecipes(changed), {salad:2,egg:3});
  const clearMenu = F.rebuildCart(changed, {});
  assert.deepEqual(F.cartRecipes(clearMenu), {salad:2});
  close(F.ingredients(clearMenu, recipes).find(item => item.name === 'фасоль готовая').quantity, 200);
});
test('legacy shopping entries migrate to manual and survive menu updates', () => {
  const migrated = F.rebuildCart({oat:2}, {pasta:1});
  assert.deepEqual(migrated.manual, {oat:2});
  assert.deepEqual(migrated.menu, {pasta:1});
  close(F.ingredients(migrated, recipes).find(item => item.name === 'овсяные хлопья').quantity, 90);
});
test('shopping items can be checked, removed and restored', () => {
  const cart = F.rebuildCart(null, {egg:1});
  cart.checked['яйцо|шт.'] = true;
  cart.removed['зелень|г'] = true;
  const items = F.ingredients(cart, recipes);
  assert.equal(items.find(item => item.name === 'яйцо').checked, true);
  assert.equal(items.some(item => item.name === 'зелень'), false);
  assert.deepEqual(F.rebuildCart(cart, {egg:1}), cart);
  cart.removed = {};
  assert.equal(F.ingredients(cart, recipes).some(item => item.name === 'зелень'), true);
});
console.log(`${checks} food scenario checks passed`);
