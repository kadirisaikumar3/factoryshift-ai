# FactoryShift AI

## AI-Assisted Production & Energy Scheduling for Smarter Factories

FactoryShift AI is a production scheduling and energy optimization platform designed to help manufacturing teams make better operational decisions.

The platform evaluates production orders, machine availability, processing constraints, priorities, deadlines, and time-based energy tariffs to generate an optimized production schedule.

It also provides an explainable impact layer that helps users understand **why a schedule changes, what it costs, and how factory conditions affect the plan**.

---

## Live Demo

### Frontend

https://factoryshift-ai.vercel.app/

### Backend API

https://factoryshift-ai-backend.onrender.com/

### Health Check

https://factoryshift-ai-backend.onrender.com/api/health

---

## Problem

Manufacturing facilities continuously need to decide:

- Which production orders should be processed
- Which machines should process each order
- When each order should run
- How to satisfy production deadlines
- How to use available machine capacity
- How to reduce energy costs
- How to control peak power demand
- How production plans should change when factory conditions change

Poor scheduling can result in:

- Higher energy costs
- Increased peak demand
- Machine underutilization
- Production delays
- Inefficient capacity utilization
- Operational disruptions

Traditional planning can make these trade-offs difficult to evaluate quickly.

---

## Solution

FactoryShift AI combines a constraint-aware scheduling engine with an explainable impact and scenario analysis layer.

The system:

1. Loads factory machines, production orders, and energy tariffs.
2. Builds a baseline production schedule.
3. Evaluates production constraints and machine capacity.
4. Generates an optimized schedule.
5. Compares baseline and optimized performance.
6. Calculates energy cost and peak-demand impact.
7. Simulates possible factory changes.
8. Explains the operational consequences of each scenario.

The goal is not only to produce a schedule, but to help factory teams understand the **trade-offs behind the schedule**.

---

## Key Features

### Factory Dashboard

- Machine availability overview
- Production order overview
- Energy tariff windows
- Factory operational status
- Machine utilization analysis

### Production Optimization

- Baseline schedule generation
- Optimized production scheduling
- Machine assignment
- Deadline-aware scheduling
- Priority-aware scheduling
- Energy-cost-aware scheduling
- Peak-demand reduction
- Machine utilization analysis

### Optimization Impact

The system compares the baseline and optimized schedules using:

- Total energy cost
- Energy savings
- Energy savings percentage
- Peak demand
- Peak demand reduction
- Deadline compliance
- Late-order count
- Average machine utilization

### What-If Simulation

FactoryShift AI supports four operational scenarios:

#### 1. Energy Price Change

Simulate changes in electricity prices and evaluate the effect on:

- Energy cost
- Schedule
- Peak demand
- Deadline performance

#### 2. Machine Downtime

Simulate an unavailable machine and evaluate:

- Affected orders
- Schedule changes
- Blocked orders
- Production hours blocked
- Deadline impact
- Energy impact

#### 3. Machine Maintenance

Simulate a planned maintenance window and evaluate:

- Lost machine availability
- Schedule changes
- Affected orders
- Deadline performance
- Energy impact

#### 4. Demand Change

Simulate an increase or decrease in production demand and evaluate:

- Additional production requirements
- Production hours required
- Affected orders
- Energy cost
- Peak demand
- Deadline performance

### Explainable Scenario Analysis

Instead of showing only raw numbers, FactoryShift AI generates human-readable explanations describing:

- What changed
- Why the schedule changed
- How many orders were affected
- Whether deadlines were preserved
- How energy cost changed
- How peak demand changed
- Whether production became blocked

---

## Optimization Results

A verified production optimization run produced the following results:

| Metric | Baseline | Optimized |
|---|---:|---:|
| Energy Cost | ₹13,810 | ₹12,705 |
| Energy Savings | — | ₹1,105 |
| Savings Percentage | — | 8% |
| Peak Demand | 185 kW | 85 kW |
| Peak Demand Reduction | — | 100 kW |
| Late Orders | 0 | 0 |
| On-Time Orders | 5 | 5 |
| Average Machine Utilization | 24.65% | 24.65% |

### Result

FactoryShift AI reduced projected energy cost by **₹1,105** while maintaining all five production orders within their deadlines.

Peak demand was reduced from **185 kW to 85 kW**, a reduction of **100 kW**.

---

## How It Works

```text
                    Factory Data
                         |
        +----------------+----------------+
        |                |                |
     Machines          Orders          Tariffs
        |                |                |
        +----------------+----------------+
                         |
                         v
              Constraint Validation
                         |
                         v
              Scheduling & Optimization
                         |
              +----------+----------+
              |                     |
              v                     v
      Optimized Schedule       Impact Analysis
              |                     |
              +----------+----------+
                         |
                         v
                Explainable Insights
                         |
                         v
              Actionable Factory Plan
```

---

## What-If Simulation Flow

```text
                Optimized Baseline
                        |
                        v
                 Select Scenario
                        |
       +----------------+----------------+
       |                |                |
 Energy Price      Machine           Demand
   Change          Disruption        Change
       |                |                |
       +----------------+----------------+
                        |
                        v
                Run Simulation
                        |
                        v
              Scenario Optimization
                        |
                        v
                 Impact Analysis
                        |
                        v
             Scenario Explanation
```

---

## Technology Stack

### Frontend

- React.js
- Vite
- Tailwind CSS
- Recharts
- Lucide React
- Axios
- React Router

### Backend

- Node.js
- Express.js
- REST APIs

### Database

- MongoDB Atlas
- Mongoose

### Optimization

- Constraint-aware scheduling
- Rule-based scheduling logic
- Priority handling
- Machine capacity constraints
- Energy tariff evaluation
- Deadline evaluation
- Peak-demand analysis

### Explainability

- Deterministic explanation service
- Optimization impact analysis
- Scenario impact analysis
- Human-readable operational explanations

### Development

- Visual Studio Code
- Git
- GitHub
- PowerShell
- API testing with REST/cURL

### Deployment

- Vercel — Frontend
- Render — Backend
- MongoDB Atlas — Database

---

## Architecture

```text
                    User
                     |
                     v
          +----------------------+
          | React Frontend       |
          | Vercel               |
          +----------+-----------+
                     |
                     | REST API
                     v
          +----------------------+
          | Node.js + Express    |
          | Render               |
          +----------+-----------+
                     |
          +----------+-----------+
          |                      |
          v                      v
+------------------+    +----------------------+
| Optimization     |    | Simulation Engine    |
| Engine            |    |                      |
+------------------+    +----------------------+
          |                      |
          +----------+-----------+
                     |
                     v
          +----------------------+
          | Explanation & Impact |
          | Analysis             |
          +----------+-----------+
                     |
                     v
          +----------------------+
          | MongoDB Atlas        |
          +----------------------+
```

---

## API Endpoints

### Health

```http
GET /api/health
```

### Machines

```http
GET /api/machines
```

### Production Orders

```http
GET /api/orders
```

### Energy Tariffs

```http
GET /api/tariffs
```

### Optimization

```http
POST /api/optimization/run
```

### Simulation

```http
POST /api/simulation/run
```

Supported simulation types:

```text
energy_price
machine_downtime
machine_maintenance
demand_change
```

### Optimization Explanation

```http
POST /api/explanation/run
```

### Scenario Explanation

```http
POST /api/explanation/scenario
```

---

## Example Simulation Requests

### Energy Price

```json
{
  "type": "energy_price",
  "percentage": 25
}
```

### Machine Downtime

```json
{
  "type": "machine_downtime",
  "machineId": "CNC-01"
}
```

### Machine Maintenance

```json
{
  "type": "machine_maintenance",
  "machineId": "CNC-01",
  "maintenanceStartHour": 14,
  "maintenanceDurationHours": 4
}
```

### Demand Change

```json
{
  "type": "demand_change",
  "percentage": 20
}
```

---

## Project Structure

```text
factoryshift-ai/
|
+-- frontend/
|   +-- src/
|   +-- public/
|   +-- package.json
|   +-- vite.config.js
|
+-- backend/
|   +-- src/
|       +-- config/
|       +-- controllers/
|       +-- middleware/
|       +-- models/
|       +-- routes/
|       +-- services/
|       +-- utils/
|       +-- server.js
|   +-- package.json
|
+-- assets/
+-- docs/
+-- scripts/
|
+-- .env.example
+-- .gitignore
+-- PROJECT_SPEC.md
+-- README.md
```

---

## Local Development

### 1. Clone the repository

```bash
git clone https://github.com/kadirisaikumar3/factoryshift-ai.git
cd factoryshift-ai
```

### 2. Backend setup

```bash
cd backend
npm install
npm start
```

The backend runs on:

```text
http://localhost:5000
```

### 3. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on:

```text
http://localhost:5173
```

---

## Environment Variables

### Backend

Create a `.env` file in the project root:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
CLIENT_URL=http://localhost:5173
```

### Frontend

Create:

```text
frontend/.env
```

with:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Never commit `.env` files or database credentials to GitHub.

---

## Production Deployment

### Frontend

The React application is deployed using Vercel.

```text
https://factoryshift-ai.vercel.app/
```

### Backend

The Node.js/Express API is deployed using Render.

```text
https://factoryshift-ai-backend.onrender.com/
```

### Database

Production data connectivity is provided through MongoDB Atlas.

---

## Production Verification

The deployed application has been verified through live API and browser testing.

Verified endpoints include:

```text
GET  /api/health                  200 OK
GET  /api/machines                200 OK
GET  /api/orders                  200 OK
GET  /api/tariffs                 200 OK
POST /api/optimization/run        200 OK
POST /api/simulation/run          200 OK
```

The following simulation scenarios were also verified against the deployed backend:

```text
Energy Price Change       PASS
Machine Downtime          PASS
Machine Maintenance      PASS
Demand Change             PASS
```

The production frontend successfully communicates with the Render backend through the configured production CORS origin.

---

## Screenshots

### Factory Dashboard

The main FactoryShift AI dashboard provides an overview of factory operations, production orders, machine utilization, energy consumption, and scheduling insights.

![FactoryShift AI Dashboard](docs/screenshots/01-dashboard.png)

### Optimization Impact

FactoryShift AI compares the baseline production plan with the optimized schedule and highlights energy savings and peak-demand reduction.

![Optimization Impact](docs/screenshots/02-optimization-impact.png)

### Machine Utilization & Energy Tariffs

The dashboard provides visibility into machine utilization and time-based energy tariff periods used by the optimization engine.

![Machine Utilization and Energy Tariffs](docs/screenshots/03-machine-utilization-tariffs.png)

### Optimized Production Schedule

The optimized schedule shows machine assignments, production windows, processing duration, energy cost, priority, and deadline status.

![Optimized Production Schedule](docs/screenshots/04-optimized-schedule.png)

---

### What-If Simulation — Energy Price

FactoryShift AI can simulate changes in electricity prices and evaluate their effect on the production plan and energy cost.

![Energy Price Scenario Impact 1](docs/screenshots/05-energy-price-impact1.png)

![Energy Price Scenario Impact 2](docs/screenshots/05-energy-price-impact2.png)

![Energy Price Scenario Explanation](docs/screenshots/06-energy-price-explanation.png)

---

### What-If Simulation — Machine Downtime

Machine downtime simulation evaluates the operational impact of an unavailable machine, including affected orders, schedule changes, and blocked production.

![Machine Downtime Impact 1](docs/screenshots/07-machine-downtime-impact1.png)

![Machine Downtime Impact 2](docs/screenshots/08-machine-downtime-impact2.png)

![Machine Downtime Impact 3](docs/screenshots/09-machine-downtime-impact3.png)

![Machine Downtime Explanation](docs/screenshots/10-machine-downtime-explanation.png)

---

### What-If Simulation — Machine Maintenance

Planned maintenance simulation evaluates machine availability, schedule changes, deadline performance, and energy impact.

![Machine Maintenance Impact 1](docs/screenshots/11-maintenance-impact1.png)

![Machine Maintenance Impact 2](docs/screenshots/12-maintenance-impact2.png)

![Machine Maintenance Impact 3](docs/screenshots/13-maintenance-impact3.png)

![Machine Maintenance Explanation](docs/screenshots/14-maintenance-explanation.png)

---

### What-If Simulation — Demand Change

Demand simulation evaluates the effect of increased production requirements on workload, schedule changes, energy cost, and peak demand.

![Demand Change Impact 1](docs/screenshots/15-demand-impact1.png)

![Demand Change Impact 2](docs/screenshots/16-demand-impact2.png)

![Demand Change Impact 3](docs/screenshots/17-demand-impact3.png)

![Demand Change Explanation](docs/screenshots/18-demand-explanation.png)

---



## Target Users

FactoryShift AI is designed for:

- Production Managers
- Operations Managers
- Factory Planners
- Manufacturing Operations Teams

---

## Innovation

FactoryShift AI goes beyond displaying factory data.

It combines:

```text
Production Scheduling
        +
Energy-Aware Optimization
        +
Machine Capacity Analysis
        +
What-If Simulation
        +
Explainable Impact Analysis
```

This allows operations teams to understand not only:

> **What schedule should we use?**

but also:

> **Why is this schedule better?**

and:

> **What happens if factory conditions change?**

---

## Hackathon

**LT HackFest 2026**

**Theme:** Open Innovation

**Project:** FactoryShift AI

**Focus:** AI-assisted production and energy scheduling for smart manufacturing.

---

## Future Scope

Potential future extensions include:

- ERP integration
- Manufacturing Execution System (MES) integration
- IoT and smart-meter integration
- Real-time production rescheduling
- Multi-factory optimization
- Advanced demand forecasting
- Dynamic energy-price integration
- Automated scenario planning
- Enterprise analytics and reporting
- Historical optimization analytics

---

## Project Status

**Production Demo Ready**

FactoryShift AI has been deployed and verified across the frontend, backend APIs, optimization engine, simulation engine, and scenario explanation workflow.

---

## License

This project was developed as part of LT HackFest 2026.