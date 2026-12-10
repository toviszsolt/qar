# Qar Use Cases

This catalog is organized by the data problem being solved rather than by industry, so you can start from the shape of work in front of you: filtering a list, grouping numbers, joining two arrays or cleaning up a payload.

Each example starts from a small in-memory dataset and shows the Qar call that answers one concrete question about it. The `// =>` comment shows the result for that input.

Every example is self-contained apart from this import:

```javascript
import Qar from 'qarjs';
```

The `data` variable is the Qar collection. Rename it to fit your domain (`customers`, `orders`, `events`, and so on). Only plain data is supported: `null`, `undefined`, strings, numbers, booleans, arrays and plain objects. The snippets are executed by the test suite, so they keep working as the implementation changes.

The full API reference, query operators and aggregation pipeline are documented in the [Qar README](./README.md). This page collects worked examples that build on it.

## Contents

- [Business and Enterprise](#business-and-enterprise)
- [Developer Infrastructure](#developer-infrastructure)
- [Data Processing and Integration](#data-processing-and-integration)
- [E-commerce](#e-commerce)
- [Content and Media](#content-and-media)
- [Analytics and Reporting](#analytics-and-reporting)
- [IoT and Sensor Data](#iot-and-sensor-data)
- [Knowledge Graphs and Structured Relationships](#knowledge-graphs-and-structured-relationships)
- [Specialized Domains](#specialized-domains)

## Business and Enterprise

### CRM: filter customers by status and revenue

Narrow a customer list to active accounts above a revenue floor, using two conditions on the same document.

```javascript
const data = new Qar([
  { name: 'Acme', status: 'active', revenue: 120000 },
  { name: 'Globex', status: 'lead', revenue: 0 },
  { name: 'Initech', status: 'active', revenue: 85000 },
]);

const result = data
  .find({
    status: 'active',
    revenue: { $gte: 50000 },
  })
  .toArray();
// => [{ name: 'Acme', ... }, { name: 'Initech', ... }]
```

### ERP: open order value per customer

Filter open orders, then group them per customer to get both the order count and the total value in one pass.

```javascript
const data = new Qar([
  { customer: 'Acme', status: 'open', total: 1200 },
  { customer: 'Acme', status: 'paid', total: 800 },
  { customer: 'Globex', status: 'open', total: 2400 },
]);

const result = data.aggregate([
  { $match: { status: 'open' } },
  { $group: { _id: '$customer', orderCount: { $sum: 1 }, total: { $sum: '$total' } } },
  { $sort: { total: -1 } },
]);
// => [{ _id: 'Globex', orderCount: 1, total: 2400 }, { _id: 'Acme', orderCount: 1, total: 1200 }]
```

### HR: find employees by skill

Find employees in a department whose skill list contains a specific technology. `$in` also matches values inside an array field.

```javascript
const data = new Qar([
  { name: 'Anna', department: 'Engineering', skills: ['JavaScript', 'Node.js', 'SQL'] },
  { name: 'Ben', department: 'Sales', skills: ['CRM', 'Negotiation'] },
  { name: 'Chloe', department: 'Engineering', skills: ['JavaScript', 'React'] },
]);

const result = data
  .find({
    department: 'Engineering',
    skills: { $in: ['Node.js'] },
  })
  .toArray();
// => [{ name: 'Anna', ... }]
```

### Project management: overdue, unfinished tasks

Combine a status exclusion with a due-date bound, then sort by priority so the most urgent tasks come first.

```javascript
const data = new Qar([
  { title: 'Build API', status: 'in_progress', due: '2026-12-01', priority: 1 },
  { title: 'Write docs', status: 'done', due: '2026-11-20', priority: 2 },
  { title: 'Run tests', status: 'todo', due: '2026-12-05', priority: 1 },
]);

const result = data
  .find({
    status: { $ne: 'done' },
    due: { $lt: '2026-12-10' },
  })
  .sort({ priority: 1 })
  .toArray();
// => [{ title: 'Build API', ... }, { title: 'Run tests', ... }]
```

### Procurement: lowest supplier offer per product

Group offers by product and keep the lowest price per group with `$min`, turning a flat offer list into a comparison table.

```javascript
const data = new Qar([
  { product: 'SSD', supplier: 'A', price: 85 },
  { product: 'SSD', supplier: 'B', price: 79 },
  { product: 'RAM', supplier: 'A', price: 42 },
  { product: 'RAM', supplier: 'C', price: 45 },
]);

const result = data.aggregate([
  { $group: { _id: '$product', lowestPrice: { $min: '$price' } } },
  { $sort: { _id: 1 } },
]);
// => [{ _id: 'RAM', lowestPrice: 42 }, { _id: 'SSD', lowestPrice: 79 }]
```

### Finance: monthly costs by category

Restrict the data to a billing period with a date range, then summarize both the total and the average per category.

```javascript
const data = new Qar([
  { date: '2026-11-02', category: 'hosting', amount: 120 },
  { date: '2026-11-08', category: 'marketing', amount: 500 },
  { date: '2026-11-15', category: 'hosting', amount: 140 },
  { date: '2026-12-01', category: 'marketing', amount: 300 },
]);

const result = data.aggregate([
  { $match: { date: { $gte: '2026-11-01', $lt: '2026-12-01' } } },
  {
    $group: {
      _id: '$category',
      total: { $sum: '$amount' },
      average: { $avg: '$amount' },
    },
  },
]);
// => [{ _id: 'hosting', total: 260, average: 130 }, { _id: 'marketing', total: 500, average: 500 }]
```

## Developer Infrastructure

### Configuration engine: find production services with error logging

Read deeply nested configuration values with dot notation, so no flattening or defensive property access is needed.

```javascript
const data = new Qar([
  { service: 'api', config: { environment: 'production', logging: { level: 'error' } } },
  { service: 'worker', config: { environment: 'development', logging: { level: 'debug' } } },
]);

const result = data
  .find({
    'config.environment': 'production',
    'config.logging.level': 'error',
  })
  .toArray();
// => [{ service: 'api', ... }]
```

### Feature flags: eligible users

Evaluate a flag rule against user attributes and return only the users the rule applies to.

```javascript
const data = new Qar([
  { userId: 1, country: 'HU', plan: 'pro', active: true },
  { userId: 2, country: 'US', plan: 'free', active: true },
  { userId: 3, country: 'HU', plan: 'free', active: false },
]);

const result = data
  .find({
    country: 'HU',
    plan: 'pro',
    active: true,
  })
  .toArray();
// => [{ userId: 1, ... }]
```

### Permission engine: check a role for a permission

Answer a yes/no authorization question with `exists` instead of materializing the matching documents.

```javascript
const data = new Qar([
  { role: 'admin', permissions: ['read', 'write', 'delete'] },
  { role: 'editor', permissions: ['read', 'write'] },
  { role: 'viewer', permissions: ['read'] },
]);

const result = data.exists({
  role: 'editor',
  permissions: { $in: ['write'] },
});
// => true
```

### Test data engine: select valid users with an email

Pick fixtures by type and validity, and require that a nested field actually exists.

```javascript
const data = new Qar([
  { id: 1, type: 'user', valid: true, profile: { email: 'anna@test.com' } },
  { id: 2, type: 'user', valid: false, profile: { email: null } },
  { id: 3, type: 'order', valid: true, profile: null },
]);

const result = data
  .find({
    type: 'user',
    valid: true,
    'profile.email': { $exists: true },
  })
  .toArray();
// => [{ id: 1, ... }]
```

### Mock API: filter in-memory products

Serve an API-shaped response from a plain array by combining an availability and a price condition.

```javascript
const data = new Qar([
  { id: 1, name: 'Product A', price: 100, stock: 5 },
  { id: 2, name: 'Product B', price: 250, stock: 0 },
  { id: 3, name: 'Product C', price: 180, stock: 12 },
]);

const result = data
  .find({
    stock: { $gt: 0 },
    price: { $lte: 200 },
  })
  .toArray();
// => [{ id: 1, ... }, { id: 3, ... }]
```

### Event processing: count events by type

Group an event stream by type and sort the counts to get a quick activity breakdown.

```javascript
const data = new Qar([
  { type: 'login', userId: 1 },
  { type: 'login', userId: 2 },
  { type: 'purchase', userId: 1 },
  { type: 'login', userId: 3 },
]);

const result = data.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }]);
// => [{ _id: 'login', count: 3 }, { _id: 'purchase', count: 1 }]
```

## Data Processing and Integration

### Web server log analysis: traffic, errors and latency per endpoint

Group access-log entries by method and path and derive request counts, error counts, error rate and average response time in one pipeline.

```javascript
const data = new Qar([
  { method: 'GET', path: '/api/users', status: 200, ip: '10.0.0.1', ms: 42 },
  { method: 'GET', path: '/api/users', status: 500, ip: '10.0.0.2', ms: 380 },
  { method: 'GET', path: '/api/orders', status: 200, ip: '10.0.0.1', ms: 120 },
  { method: 'GET', path: '/api/orders', status: 404, ip: '10.0.0.2', ms: 15 },
  { method: 'POST', path: '/api/orders', status: 201, ip: '10.0.0.3', ms: 210 },
]);

const result = data.aggregate([
  {
    $group: {
      _id: { method: '$method', path: '$path' },
      requests: { $sum: 1 },
      errors: { $sum: { $cond: [{ $gte: ['$status', 500] }, 1, 0] } },
      avgResponseTime: { $avg: '$ms' },
    },
  },
  {
    $project: {
      _id: 1,
      requests: 1,
      errors: 1,
      avgResponseTime: 1,
      errorRate: {
        $cond: [{ $eq: ['$requests', 0] }, 0, { $multiply: [{ $divide: ['$errors', '$requests'] }, 100] }],
      },
    },
  },
  { $sort: { requests: -1, '_id.path': 1 } },
]);
// => [{ _id: { method: 'GET', path: '/api/orders' }, requests: 2, errors: 0, avgResponseTime: 67.5, errorRate: 0 }, ...]
```

The client addresses behind a set of log entries come from the same collection:

```javascript
const data = new Qar([
  { method: 'GET', path: '/api/users', status: 500, ip: '10.0.0.2' },
  { method: 'GET', path: '/api/users', status: 200, ip: '10.0.0.1' },
  { method: 'GET', path: '/api/orders', status: 500, ip: '10.0.0.2' },
]);

const result = data.distinct('ip', { status: { $gte: 500 } });
// => ['10.0.0.2']
```

### API response transformation: normalize provider payloads

Map two different provider payload shapes onto one response contract with `$ifNull`, `$toUpper` and arithmetic, without writing per-provider mapping code. `$ifNull` evaluates its fallback only when the first value is `null` or missing, so the arithmetic branch stays dormant for payloads that already carry `amount_cents`.

```javascript
const data = new Qar([
  {
    provider: 'stripe',
    payload: { id: 'ch_1', amount_cents: 2500, currency: 'usd', customer: { email: 'anna@test.com' } },
  },
  {
    provider: 'paypal',
    payload: { transactionId: 'TX-9', total: 12.5, currencyCode: 'EUR', payer: { email: 'ben@test.com' } },
  },
]);

const result = data.aggregate([
  {
    $project: {
      provider: 1,
      paymentId: { $ifNull: ['$payload.id', '$payload.transactionId'] },
      amount: { $ifNull: ['$payload.amount_cents', { $multiply: ['$payload.total', 100] }] },
      currency: { $toUpper: { $ifNull: ['$payload.currency', '$payload.currencyCode'] } },
      email: { $ifNull: ['$payload.customer.email', '$payload.payer.email'] },
    },
  },
]);
// => [{ provider: 'stripe', paymentId: 'ch_1', amount: 2500, currency: 'USD', email: 'anna@test.com' }, ...]
```

### Data quality: find invalid records

Flag records that fail a simple validation rule set: missing fields, unexpected values and impossible quantities.

```javascript
const data = new Qar([
  { id: 'u-1', email: 'anna@test.com', status: 'active', quantity: 2 },
  { id: 'u-2', status: 'active', quantity: 1 },
  { id: 'u-3', email: 'chloe@test.com', status: 'ACTIVE', quantity: 0 },
  { id: 'u-4', email: 'dan@test.com', status: 'inactive', quantity: 5 },
]);

const result = data
  .find({
    $or: [{ email: { $exists: false } }, { status: { $nin: ['active', 'inactive'] } }, { quantity: { $lte: 0 } }],
  })
  .toArray();
// => [{ id: 'u-2', ... }, { id: 'u-3', ... }]
```

### Data quality: detect duplicate identifiers

Count rows per identifier, then filter the grouped result with a second `$match` to list duplicates only.

```javascript
const data = new Qar([
  { id: 'u-1', email: 'anna@test.com' },
  { id: 'u-1', email: 'anna@test.com' },
  { id: 'u-2', email: 'ben@test.com' },
  { id: 'u-3', email: 'chloe@test.com' },
]);

const result = data.aggregate([{ $group: { _id: '$id', count: { $sum: 1 } } }, { $match: { count: { $gt: 1 } } }]);
// => [{ _id: 'u-1', count: 2 }]
```

## E-commerce

### Product catalog: filter by category, price and nested specs

Combine three conditions across top-level and nested fields to model a typical catalog filter UI.

```javascript
const data = new Qar([
  { name: 'Laptop A', category: 'laptop', price: 350000, specs: { ram: 16, storage: 512 } },
  { name: 'Laptop B', category: 'laptop', price: 480000, specs: { ram: 32, storage: 1024 } },
  { name: 'Laptop C', category: 'laptop', price: 280000, specs: { ram: 8, storage: 256 } },
]);

const result = data
  .find({
    category: 'laptop',
    price: { $lte: 400000 },
    'specs.ram': { $gte: 16 },
  })
  .toArray();
// => [{ name: 'Laptop A', ... }]
```

### Recommendations: match a user's interests and budget

Match a tag inside an array field and cap the result by price to produce a candidate recommendation set.

```javascript
const data = new Qar([
  { id: 1, category: 'electronics', tags: ['gaming', 'portable'], price: 200000 },
  { id: 2, category: 'electronics', tags: ['office'], price: 150000 },
  { id: 3, category: 'electronics', tags: ['gaming'], price: 300000 },
]);

const result = data
  .find({
    category: 'electronics',
    tags: { $in: ['gaming'] },
    price: { $lte: 250000 },
  })
  .toArray();
// => [{ id: 1, ... }]
```

### Cart analysis: total value per user

Unwind the line items, compute each line total with an expression, and sum it per user.

```javascript
const data = new Qar([
  {
    userId: 1,
    items: [
      { price: 100, quantity: 2 },
      { price: 50, quantity: 1 },
    ],
  },
  { userId: 2, items: [{ price: 200, quantity: 3 }] },
]);

const result = data.aggregate([
  { $unwind: '$items' },
  {
    $group: {
      _id: '$userId',
      total: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
    },
  },
  { $sort: { _id: 1 } },
]);
// => [{ _id: 1, total: 250 }, { _id: 2, total: 600 }]
```

### Order analysis: average order value

Use a `null` group key to aggregate the whole collection into a single KPI row.

```javascript
const data = new Qar([
  { customer: 'A', total: 120 },
  { customer: 'B', total: 250 },
  { customer: 'C', total: 180 },
  { customer: 'D', total: 450 },
]);

const result = data.aggregate([
  {
    $group: {
      _id: null,
      orders: { $sum: 1 },
      revenue: { $sum: '$total' },
      averageOrderValue: { $avg: '$total' },
    },
  },
]);
// => [{ _id: null, orders: 4, revenue: 1000, averageOrderValue: 250 }]
```

### Price and stock: products that need restocking

Find items at or below a stock threshold, which is the kind of query a low-stock alert runs.

```javascript
const data = new Qar([
  { sku: 'A-001', stock: 12, price: 100 },
  { sku: 'B-002', stock: 0, price: 250 },
  { sku: 'C-003', stock: 2, price: 180 },
]);

const result = data
  .find({
    stock: { $lte: 2 },
  })
  .toArray();
// => [{ sku: 'B-002', ... }, { sku: 'C-003', ... }]
```

### Product attributes: count products per category

Group by one attribute and count the rows per group to get a category distribution.

```javascript
const data = new Qar([
  { category: 'laptop', brand: 'A' },
  { category: 'laptop', brand: 'B' },
  { category: 'phone', brand: 'A' },
  { category: 'tablet', brand: 'C' },
]);

const result = data.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]);
// => [{ _id: 'laptop', count: 2 }, { _id: 'phone', count: 1 }, { _id: 'tablet', count: 1 }]
```

## Content and Media

### Headless CMS: published articles by author

Filter by publication status and by a nested author field, combining a top-level and a dotted condition.

```javascript
const data = new Qar([
  { title: 'Article A', status: 'published', category: 'tech', author: { name: 'Anna' } },
  { title: 'Article B', status: 'draft', category: 'tech', author: { name: 'Ben' } },
  { title: 'Article C', status: 'published', category: 'business', author: { name: 'Anna' } },
]);

const result = data
  .find({
    status: 'published',
    'author.name': 'Anna',
  })
  .toArray();
// => [{ title: 'Article A', ... }, { title: 'Article C', ... }]
```

### Multilingual content: published Hungarian translations

Reach into a language-specific sub-document to check a per-locale publishing flag.

```javascript
const data = new Qar([
  { id: 1, translations: { hu: { title: 'Hello', published: true }, en: { title: 'Hello' } } },
  { id: 2, translations: { hu: { title: 'Draft', published: false }, en: { title: 'Draft' } } },
]);

const result = data
  .find({
    'translations.hu.published': true,
  })
  .toArray();
// => [{ id: 1, ... }]
```

### Taxonomy: articles that contain both tags

Use `$all` when every listed tag must be present, instead of checking each tag separately.

```javascript
const data = new Qar([
  { title: 'Article A', tags: ['javascript', 'backend'] },
  { title: 'Article B', tags: ['frontend', 'react'] },
  { title: 'Article C', tags: ['javascript', 'frontend'] },
]);

const result = data
  .find({
    tags: { $all: ['javascript', 'frontend'] },
  })
  .toArray();
// => [{ title: 'Article C', ... }]
```

### Media metadata: find large images

Filter media by type and by a nested numeric metadata field.

```javascript
const data = new Qar([
  { file: 'a.jpg', type: 'image', metadata: { width: 1920, height: 1080 } },
  { file: 'b.jpg', type: 'image', metadata: { width: 640, height: 480 } },
  { file: 'c.mp4', type: 'video', metadata: { duration: 120 } },
]);

const result = data
  .find({
    type: 'image',
    'metadata.width': { $gte: 1200 },
  })
  .toArray();
// => [{ file: 'a.jpg', ... }]
```

### Document versions: list versions newest first

Select the versions of one document and sort them descending by version number.

```javascript
const data = new Qar([
  { documentId: 1, version: 1, status: 'archived' },
  { documentId: 1, version: 2, status: 'published' },
  { documentId: 1, version: 3, status: 'draft' },
]);

const result = data.find({ documentId: 1 }).sort({ version: -1 }).toArray();
// => [{ version: 3, ... }, { version: 2, ... }, { version: 1, ... }]
```

### Content quality: find documents with missing metadata

Use `$or` with `$exists` and empty-string checks to surface documents that fail a content checklist.

```javascript
const data = new Qar([
  { title: 'Article A', slug: 'article-a', seo: { description: 'Description' } },
  { title: 'Article B', slug: '', seo: { description: '' } },
  { title: 'Article C', seo: {} },
]);

const result = data
  .find({
    $or: [
      { slug: { $exists: false } },
      { slug: '' },
      { 'seo.description': '' },
      { 'seo.description': { $exists: false } },
    ],
  })
  .toArray();
// => [{ title: 'Article B', ... }, { title: 'Article C', ... }]
```

## Analytics and Reporting

### Dashboard: daily revenue

Group transactions by day and sum the revenue, the classic shape a dashboard chart expects.

```javascript
const data = new Qar([
  { date: '2026-12-01', revenue: 1200 },
  { date: '2026-12-01', revenue: 800 },
  { date: '2026-12-02', revenue: 1500 },
  { date: '2026-12-02', revenue: 600 },
]);

const result = data.aggregate([{ $group: { _id: '$date', revenue: { $sum: '$revenue' } } }, { $sort: { _id: 1 } }]);
// => [{ _id: '2026-12-01', revenue: 2000 }, { _id: '2026-12-02', revenue: 2100 }]
```

### Time series: weekly sales

Aggregate a metric into fixed time buckets and sort them chronologically.

```javascript
const data = new Qar([
  { week: '2026-W48', sales: 120 },
  { week: '2026-W48', sales: 80 },
  { week: '2026-W49', sales: 150 },
  { week: '2026-W49', sales: 90 },
]);

const result = data.aggregate([{ $group: { _id: '$week', total: { $sum: '$sales' } } }, { $sort: { _id: 1 } }]);
// => [{ _id: '2026-W48', total: 200 }, { _id: '2026-W49', total: 240 }]
```

### Pivot: revenue by region and product type

Group by an embedded object key to build a two-dimensional breakdown, then sort by both dimensions.

```javascript
const data = new Qar([
  { region: 'HU', type: 'hardware', revenue: 100 },
  { region: 'HU', type: 'software', revenue: 200 },
  { region: 'DE', type: 'hardware', revenue: 300 },
  { region: 'DE', type: 'software', revenue: 400 },
]);

const result = data.aggregate([
  {
    $group: {
      _id: { region: '$region', type: '$type' },
      revenue: { $sum: '$revenue' },
    },
  },
  { $sort: { '_id.region': 1, '_id.type': 1 } },
]);
// => [{ _id: { region: 'DE', type: 'hardware' }, revenue: 300 }, ...]
```

### KPI: conversion rate

Count two event types in one group with conditional sums, then derive a percentage in a second stage.

```javascript
const data = new Qar([
  { event: 'visit' },
  { event: 'visit' },
  { event: 'visit' },
  { event: 'purchase' },
  { event: 'purchase' },
]);

const result = data.aggregate([
  {
    $group: {
      _id: null,
      visits: { $sum: { $cond: [{ $eq: ['$event', 'visit'] }, 1, 0] } },
      purchases: { $sum: { $cond: [{ $eq: ['$event', 'purchase'] }, 1, 0] } },
    },
  },
  {
    $project: {
      visits: 1,
      purchases: 1,
      conversionRate: {
        $cond: [{ $eq: ['$visits', 0] }, 0, { $multiply: [{ $divide: ['$purchases', '$visits'] }, 100] }],
      },
    },
  },
]);
// => [{ visits: 3, purchases: 2, conversionRate: 66.66666666666666 }]
```

### Top N: best-selling products

Sort descending and take the first few rows with the cursor API, without an aggregation pipeline.

```javascript
const data = new Qar([
  { product: 'A', sales: 120 },
  { product: 'B', sales: 250 },
  { product: 'C', sales: 80 },
  { product: 'D', sales: 310 },
]);

const result = data.find({}).sort({ sales: -1 }).limit(3).toArray();
// => [{ product: 'D', ... }, { product: 'B', ... }, { product: 'A', ... }]
```

### Histogram: product count per price bucket

Use `$switch` as a group key to bucket values into ranges, which is exactly what a histogram needs.

```javascript
const data = new Qar([{ price: 50 }, { price: 120 }, { price: 180 }, { price: 450 }, { price: 700 }]);

const result = data.aggregate([
  {
    $group: {
      _id: {
        $switch: {
          branches: [
            { case: { $lt: ['$price', 100] }, then: '0-99' },
            { case: { $lt: ['$price', 200] }, then: '100-199' },
            { case: { $lt: ['$price', 500] }, then: '200-499' },
          ],
          default: '500+',
        },
      },
      count: { $sum: 1 },
    },
  },
  { $sort: { _id: 1 } },
]);
// => [{ _id: '0-99', count: 1 }, { _id: '100-199', count: 2 }, { _id: '200-499', count: 1 }, { _id: '500+', count: 1 }]
```

## IoT and Sensor Data

### Sensor readings: critical temperature

Find readings above a safety threshold with a single comparison operator.

```javascript
const data = new Qar([
  { device: 'sensor-1', temperature: 22.5 },
  { device: 'sensor-2', temperature: 81.2 },
  { device: 'sensor-3', temperature: 27.1 },
]);

const result = data
  .find({
    temperature: { $gte: 80 },
  })
  .toArray();
// => [{ device: 'sensor-2', ... }]
```

### Device state: offline devices

Filter a device registry by state to drive an offline-device view.

```javascript
const data = new Qar([
  { id: 'device-1', status: 'online', lastSeen: '2026-12-10T10:00:00Z' },
  { id: 'device-2', status: 'offline', lastSeen: '2026-12-09T08:00:00Z' },
  { id: 'device-3', status: 'offline', lastSeen: '2026-12-10T09:00:00Z' },
]);

const result = data
  .find({
    status: 'offline',
  })
  .toArray();
// => [{ id: 'device-2', ... }, { id: 'device-3', ... }]
```

### Threshold monitoring: high pressure

Check a threshold on a nested measurement field instead of a top-level property.

```javascript
const data = new Qar([
  { device: 'A', measurements: { pressure: 2.1, temperature: 40 } },
  { device: 'B', measurements: { pressure: 5.8, temperature: 45 } },
  { device: 'C', measurements: { pressure: 3.2, temperature: 38 } },
]);

const result = data
  .find({
    'measurements.pressure': { $gt: 5 },
  })
  .toArray();
// => [{ device: 'B', ... }]
```

### Device groups: average temperature per location

Group readings by location and compute the average temperature per site.

```javascript
const data = new Qar([
  { location: 'factory-A', temperature: 21 },
  { location: 'factory-A', temperature: 25 },
  { location: 'factory-B', temperature: 30 },
  { location: 'factory-B', temperature: 32 },
]);

const result = data.aggregate([
  {
    $group: {
      _id: '$location',
      averageTemperature: { $avg: '$temperature' },
    },
  },
  { $sort: { _id: 1 } },
]);
// => [{ _id: 'factory-A', averageTemperature: 23 }, { _id: 'factory-B', averageTemperature: 31 }]
```

### Telemetry: CPU statistics per device

Unwind per-device metric arrays, then aggregate average and maximum per device in one group.

```javascript
const data = new Qar([
  { device: 'A', metrics: [{ cpu: 20 }, { cpu: 40 }] },
  { device: 'B', metrics: [{ cpu: 60 }, { cpu: 80 }] },
]);

const result = data.aggregate([
  { $unwind: '$metrics' },
  {
    $group: {
      _id: '$device',
      averageCpu: { $avg: '$metrics.cpu' },
      maxCpu: { $max: '$metrics.cpu' },
    },
  },
  { $sort: { _id: 1 } },
]);
// => [{ _id: 'A', averageCpu: 30, maxCpu: 40 }, { _id: 'B', averageCpu: 70, maxCpu: 80 }]
```

## Knowledge Graphs and Structured Relationships

### Object relationships: users and their orders

Join two in-memory collections with `$lookup` and attach the matching orders to each user.

```javascript
const users = [
  { id: 1, name: 'Anna' },
  { id: 2, name: 'Ben' },
];

const orders = [
  { id: 101, userId: 1, total: 120 },
  { id: 102, userId: 1, total: 250 },
  { id: 103, userId: 2, total: 90 },
];

const data = new Qar(users);

const result = data.aggregate([
  {
    $lookup: {
      from: orders,
      localField: 'id',
      foreignField: 'userId',
      as: 'orders',
    },
  },
]);
// => [{ id: 1, name: 'Anna', orders: [{ id: 101, ... }, { id: 102, ... }] }, ...]
```

### Connection counts: entities with the most outgoing links

Group relationship edges by source and sort by degree to rank the most connected nodes.

```javascript
const data = new Qar([
  { source: 'A', target: 'B' },
  { source: 'A', target: 'C' },
  { source: 'A', target: 'D' },
  { source: 'B', target: 'C' },
]);

const result = data.aggregate([
  { $group: { _id: '$source', connections: { $sum: 1 } } },
  { $sort: { connections: -1 } },
]);
// => [{ _id: 'A', connections: 3 }, { _id: 'B', connections: 1 }]
```

### Hierarchies: departments under Engineering

Find the direct children of a node in an adjacency-list hierarchy.

```javascript
const data = new Qar([
  { name: 'Engineering', parent: null },
  { name: 'Backend', parent: 'Engineering' },
  { name: 'Frontend', parent: 'Engineering' },
  { name: 'Sales', parent: null },
]);

const result = data
  .find({
    parent: 'Engineering',
  })
  .toArray();
// => [{ name: 'Backend', ... }, { name: 'Frontend', ... }]
```

### Category tree: children of a category

Read one level of a category tree by matching the parent identifier.

```javascript
const data = new Qar([
  { id: 1, name: 'Electronics', parentId: null },
  { id: 2, name: 'Computers', parentId: 1 },
  { id: 3, name: 'Laptops', parentId: 2 },
  { id: 4, name: 'Phones', parentId: 1 },
]);

const result = data
  .find({
    parentId: 1,
  })
  .toArray();
// => [{ id: 2, name: 'Computers', ... }, { id: 4, name: 'Phones', ... }]
```

## Specialized Domains

### GIS: filter places by coordinate attributes

Filter geo-tagged documents by ordinary attributes and coordinate bounds, without spatial operators.

```javascript
const data = new Qar([
  { name: 'Point A', location: { lat: 47.4979, lng: 19.0402 }, type: 'shop' },
  { name: 'Point B', location: { lat: 47.5, lng: 19.05 }, type: 'office' },
  { name: 'Point C', location: { lat: 46.253, lng: 20.1414 }, type: 'shop' },
]);

const result = data
  .find({
    type: 'shop',
    'location.lat': { $gte: 47 },
  })
  .toArray();
// => [{ name: 'Point A', ... }]
```

This filters attributes; distance or polygon search would need dedicated geospatial operators.

### Game development: players with a strong sword

Use `$elemMatch` when several conditions must hold for the same array element.

```javascript
const data = new Qar([
  {
    player: 'A',
    inventory: [
      { item: 'sword', level: 5 },
      { item: 'shield', level: 2 },
    ],
  },
  { player: 'B', inventory: [{ item: 'sword', level: 10 }] },
  { player: 'C', inventory: [{ item: 'bow', level: 4 }] },
]);

const result = data
  .find({
    inventory: {
      $elemMatch: {
        item: 'sword',
        level: { $gte: 5 },
      },
    },
  })
  .toArray();
// => [{ player: 'A', ... }, { player: 'B', ... }]
```

### Marketing automation: build an engaged subscriber segment

Combine subscription state with engagement thresholds to define an audience segment.

```javascript
const data = new Qar([
  { email: 'anna@test.com', visits: 12, purchases: 3, subscribed: true },
  { email: 'ben@test.com', visits: 2, purchases: 0, subscribed: true },
  { email: 'chloe@test.com', visits: 20, purchases: 5, subscribed: false },
]);

const result = data
  .find({
    subscribed: true,
    visits: { $gte: 10 },
    purchases: { $gte: 1 },
  })
  .toArray();
// => [{ email: 'anna@test.com', ... }]
```

### Monitoring: error rate per service

Group requests by service, count errors conditionally, and derive a rate in a projection stage.

```javascript
const data = new Qar([
  { service: 'api', status: 200 },
  { service: 'api', status: 500 },
  { service: 'api', status: 200 },
  { service: 'worker', status: 500 },
  { service: 'worker', status: 500 },
]);

const result = data.aggregate([
  {
    $group: {
      _id: '$service',
      requests: { $sum: 1 },
      errors: { $sum: { $cond: [{ $gte: ['$status', 500] }, 1, 0] } },
    },
  },
  {
    $project: {
      _id: 1,
      requests: 1,
      errors: 1,
      errorRate: { $multiply: [{ $divide: ['$errors', '$requests'] }, 100] },
    },
  },
  { $sort: { _id: 1 } },
]);
// => [{ _id: 'api', requests: 3, errors: 1, errorRate: 33.33333333333333 }, { _id: 'worker', requests: 2, errors: 2, errorRate: 100 }]
```

### ETL: normalize names and email addresses

Reshape records with `$project` and string expressions to produce a normalized output shape.

```javascript
const data = new Qar([
  { firstName: 'Anna', lastName: 'Smith', email: 'ANNA@TEST.COM' },
  { firstName: 'Ben', lastName: 'Miller', email: 'BEN@TEST.COM' },
]);

const result = data.aggregate([
  {
    $project: {
      fullName: { $concat: ['$firstName', ' ', '$lastName'] },
      email: { $toLower: '$email' },
    },
  },
]);
// => [{ fullName: 'Anna Smith', email: 'anna@test.com' }, ...]
```

### Workflow engine: pending tasks without dependencies

Select runnable work items by status and by an empty dependency list, ordered by priority.

```javascript
const data = new Qar([
  { id: 1, status: 'pending', priority: 3, dependencies: [] },
  { id: 2, status: 'pending', priority: 1, dependencies: [] },
  { id: 3, status: 'pending', priority: 2, dependencies: [1] },
  { id: 4, status: 'done', priority: 1, dependencies: [] },
]);

const result = data
  .find({
    status: 'pending',
    dependencies: { $size: 0 },
  })
  .sort({ priority: 1 })
  .toArray();
// => [{ id: 2, ... }, { id: 1, ... }]
```

## What these examples show

- **Dot notation:** nested objects can be queried and sorted directly, without flattening the data first.
- **Composability:** a single pipeline can filter, group, count, join and reshape the same data, so new reporting needs rarely require a new library.
- **Source independence:** Qar only sees an array, whether it came from an API response, a JSON file, a CMS export or a test fixture.

Two details are worth knowing before you copy a snippet:

- In an aggregation `$project` stage, fields are included only when they are listed. Add `_id: 1` explicitly if you need the group key in the output.
- A `find()` projection behaves like MongoDB: `_id` is returned unless you exclude it with `_id: 0`.

## When to Use Qar

### Qar is a good fit when:

- Data is already available in memory.
- You need expressive queries over nested JavaScript objects.
- You need aggregation without introducing a database.
- You want to transform structured data using a declarative pipeline.

### Qar is not a replacement for:

- Persistent database storage.
- Distributed query execution.
- Streaming processing of unbounded datasets.
- Database indexing and transaction management.

For large or long-lived datasets, keep the database as the system of record and use Qar on the slice you have already loaded.
