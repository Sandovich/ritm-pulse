// These catalog entries describe supported records. The diary owns every saved set.
window.RitmTrainLibrary = (() => {
  const muscles = {chest:'Грудь', deltoids:'Плечи', triceps:'Трицепс'};
  const press = {
    primary: 'chest',
    secondary: ['deltoids','triceps'],
    illustration: 'press',
    frames: [
      {label:'Верхняя точка', file:'bench-press-1.png'},
      {label:'Промежуточная фаза', file:'bench-press-2.png'},
      {label:'Нижняя точка', file:'bench-press-3.png'},
    ],
    credit: {
      name: 'Bryl Lim / Everkinetic',
      source: 'https://bryllim.github.io/workout-guide/exercises/dumbbell-bench-press/',
      license: 'CC BY-SA 4.0',
      terms: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    review: 'pending',
  };
  const catalog = new Map([['жим гантелей лежа',press]]);

  function exercise(title) {
    const key = String(title ?? '').trim().toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/\s+/g,' ');
    return catalog.get(key);
  }

  function summarize(sets) {
    const counts = new Map();
    let unknown = 0;
    for (const set of sets) {
      const muscle = exercise(set.exercise)?.primary;
      if (muscle) counts.set(muscle,(counts.get(muscle)||0)+1);
      else unknown += 1;
    }
    return {counts,unknown};
  }

  return {exercise,muscles,summarize};
})();
