# FactoryShift AI

## AI-Powered Production & Energy Scheduling for Smarter Factories

FactoryShift AI is an AI-assisted production and energy scheduling platform designed to help manufacturing facilities create more efficient production plans while balancing production deadlines, machine capacity, energy costs, peak demand, and operational constraints.

## Problem

Manufacturing facilities continuously need to decide:

- Which production orders should be processed
- Which machines should process each order
- When each order should run
- How to meet production deadlines
- How to control energy consumption and peak demand

Poor production scheduling can result in:

- Higher energy costs
- Machine underutilization
- Increased peak demand
- Production delays
- Inefficient use of available capacity
- Higher operational costs

## Solution

FactoryShift AI combines a constraint-based scheduling engine with AI-assisted reasoning to generate optimized production schedules.

The platform evaluates production requirements, machine availability, processing constraints, and energy conditions to recommend a schedule that balances operational efficiency with energy-aware decision-making.

The system also explains the reasoning behind the recommended schedule so that production and operations teams can understand the trade-offs.

## Core Features

- Factory operations dashboard
- Machine management
- Production order management
- Machine capacity and availability management
- Energy tariff management
- Production schedule optimization
- Energy-cost analysis
- Machine-utilization analysis
- Peak-load analysis
- Deadline and priority analysis
- AI-generated schedule explanations
- What-if scenario simulation
- Before-vs-after optimization comparison
- Optimization impact metrics

## Key Metrics

FactoryShift AI is designed to measure the impact of an optimized schedule using metrics such as:

- Total energy cost
- Estimated energy savings
- Machine utilization
- Peak energy demand
- Production completion status
- Deadline compliance
- Estimated operational efficiency
- Estimated carbon impact

## How It Works

```text
Factory Data
     │
     ├── Machines
     ├── Production Orders
     ├── Machine Capacity
     ├── Processing Times
     ├── Priorities
     ├── Deadlines
     └── Energy Tariffs
             │
             ▼
      Constraint Validation
             │
             ▼
      Scheduling & Optimization
             │
             ▼
       Optimized Schedule
             │
       ┌─────┴─────┐
       ▼           ▼
   Impact       AI Explanation
   Analysis        & Insights
       │           │
       └─────┬─────┘
             ▼
      Actionable Factory Plan
```

## Technology Stack

### Frontend

- React.js
- Vite
- Tailwind CSS
- Recharts
- Lucide React
- Axios

### Backend

- Node.js
- Express.js
- REST APIs

### Database

- MongoDB Atlas

### AI

- Large Language Model API
- AI-assisted reasoning and explanation

### Optimization

- Constraint-based scheduling
- Rule-based and scoring-based optimization logic

### Development

- Visual Studio Code
- Git
- GitHub
- Postman / API testing tools

### Deployment

- Vercel
- Render
- MongoDB Atlas

## Project Structure

```text
factoryshift-ai/
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── backend/
│   ├── src/
│   └── package.json
│
├── docs/
│   ├── architecture/
│   ├── demo/
│   └── submission/
│
├── scripts/
├── assets/
│
├── .env.example
├── .gitignore
├── PROJECT_SPEC.md
└── README.md
```

## Target Users

FactoryShift AI is designed primarily for:

- Production Managers
- Operations Managers
- Factory Planners
- Manufacturing Operations Teams

## Innovation

FactoryShift AI is designed to go beyond simply displaying production data.

It combines production scheduling and energy-aware optimization with an AI explanation layer, allowing users to understand not only **what schedule is recommended**, but also **why it is recommended** and how the decision affects cost, utilization, peak demand, and production commitments.

## Originality

FactoryShift AI is being developed as a separate project for LT HackFest 2026 with its own:

- Problem definition
- Product concept
- Repository
- Application architecture
- User workflow
- Data model
- Optimization logic
- AI workflow
- User interface
- Demo

The project is intentionally separate from the team's other hackathon projects.

## Development Status

🚧 **Under active development for LT HackFest 2026**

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

## Hackathon

**LT HackFest 2026**

**Theme:** Open Innovation

**Project:** FactoryShift AI

**Focus:** AI-powered production and energy scheduling for smart manufacturing

---
