// A small garden that touches every table.
const id = () => crypto.randomUUID();
export function sampleGarden() {
  const zone = id(),
    plant = id(),
    product = id(),
    rule = id(),
    care = id();
  return {
    zones: [{ id: zone, name: 'Terrace', width: 4, length: 8 }],
    plants: [
      {
        id: plant,
        name: 'Tulsi',
        species: 'Holy basil',
        zoneId: zone,
        stage: 'Vegetative',
        catalogId: 'tulsi',
        potLitres: 6,
        x: 1,
        y: 2,
        photos: [],
      },
    ],
    products: [
      { id: product, name: 'Vermicompost', unit: 'kg', quantity: 4.5, category: 'Fertilizers', lowStock: 1 },
    ],
    expenses: [
      {
        id: id(),
        description: 'Vermicompost',
        category: 'Fertilizers',
        amount: 250,
        date: '2026-12-01',
        productId: product,
        quantity: 5,
      },
    ],
    care: [
      {
        id: care,
        plantId: plant,
        activity: 'Fertilize',
        date: '2026-12-02',
        notes: 'Top dressed',
        productId: product,
        quantity: 0.5,
        unit: 'kg',
      },
    ],
    careRules: [{ id: rule, plantId: plant, activity: 'Water', intervalDays: 2, startOn: '2026-12-01' }],
    careSkips: [`${rule}:2026-12-03`],
    observations: [{ id: id(), plantId: plant, date: '2026-12-05', kind: 'Growth', height: 30, notes: '' }],
    sowings: [],
    stock: [
      {
        id: id(),
        productId: product,
        delta: -0.5,
        unit: 'kg',
        date: '2026-12-02',
        reason: 'Care',
        referenceId: care,
      },
    ],
  };
}
