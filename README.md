# 🥗 HealthTracker AI Dual-Engine

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](https://opensource.org/licenses/MIT)
[![Engine: Gemini 3.5 & Groq Llama 3.2](https://img.shields.io/badge/AI-Gemini%20%2F%20Groq%20Vision-blueviolet.svg)](https://groq.com/)
[![Stack: Fullstack React & Express](https://img.shields.io/badge/Stack-React%20%2B%20Express-blue.svg)](#-technical-stack)
[![Database: MongoDB with Local Fallback](https://img.shields.io/badge/Database-MongoDB%20%2F%20JSON-teal.svg)](#-database-architecture)

An industry-grade, production-ready, intelligent wellness ecosystem designed to remove the friction from healthy lifestyle tracking. Supporting both **Google Gemini 3.5 Flash** and **Groq Llama 3.2 Vision**, HealthTracker replaces outdated manual database selection with simple plate snapshots and plain-text logging. Feel free to configure either provider for instant results.

---

## 📸 Screen Preview & Visual walkthrough

### 1. Interactive Landing Page
```
+-------------------------------------------------------------------------+
| [Apple Icon] HealthTracker                       [Log In] [Get Started] |
+-------------------------------------------------------------------------+
|                                                                         |
|                 Intelligent Nutrition, Made Effortless.                 |
|       Log meals instantly. Snap a photo of your plate or describe       |
|            what you ate in standard plain-text. Done in ms.             |
|                                                                         |
|    +------------------+  +------------------+  +------------------+     |
|    |  📸 Plate Scan   |  |   💬 Text Log    |  |  💧 Hydration    |     |
|    +------------------+  +------------------+  +------------------+     |
+-------------------------------------------------------------------------+
```
*An overview of our consumer-facing, product-led tour illustrating multimodal food scanning, text logging, fluid analytics, and multi-user profile isolation.*

### 2. Main Dashboard & AI Analytics Console
```
+-------------------------------------------------------------------------+
| [Apple] HealthTracker | [🎯 Dashboard] [📸 Scan Plate] [💬 Quick Log]   |
+-------------------------------------------------------------------------+
|  TODAY'S CALORIES                     DYNAMIC MACRONUTRIENT PROGRESS     |
|  [ 1,420 / 2,000 kcal ]               🥩 Protein:  [=========-----] 72g  |
|  (🟢 71% of daily goal reached)       🍞 Carbs:    [======--------] 145g |
|                                       🥑 Fat:      [====----------] 42g  |
|  WATER INTAKE TARGET                                                    |
|  [ 1,750 / 2,500 mL ] [ +250ml ]      7-DAY INTAKE ANALYTICS            |
|  (💧 Progress Ring Active)            Chart: Caloric Trends / Daily Goal|
+-------------------------------------------------------------------------+
```
*The user console, with real-time target rings, water logging utilities, macro indicators, and a clean Recharts-based multi-day overview.*

---

## ✨ Features Breakdown

### 🤖 Multimodal AI Plate Scanner
- **Computer Vision Extraction**: Upload any picture of your food plate (from mobile cameras or drag-and-drop desk files).
- **Gemini Vision Pipeline**: Automatically identifies separate ingredients, estimates serving portions, maps nutritional components, and provides overall confidence ratings.
- **Detailed Recipe Breakdowns**: Mixed recipes are itemized into single constituent nutrients so users learn what goes into their meals.

### 💬 Natural Language Quick-Logger
- **Conversational Entry**: Type or paste narrative, human-styled descriptions like:
  > *"100g of raw chana, 2 soft boiled eggs, and a glass of skim milk"*
- **Precision Extraction**: Our custom Gemini NLP model reads weights, volumes, and common ingredients to construct macro mappings instantly.

### 💧 Smart Hydration Companion
- **Interactive Gauges**: Real-time water logging with custom input and predefined Quick-Log cups (+250mL, +500mL, +750mL).
- **Daily Target Adjustments**: Syncs directly with global settings, calculating hydration deficits dynamically.

### 📈 Multi-User Profile Isolation
- **Authentication Gateway**: Built-in credential verification allowing distinct users to secure their independent food logs, custom goals, and history profiles.
- **Secure Sessions**: Full token/email-driven local storage synchronization paired with server-side route authentication.

### 📊 Full Data Portability (CSV Exports)
- **Instant Data Extraction**: Extract comprehensive spreadsheets (`.csv`) of entire food logs, calorie weight totals, protein balances, and meal periods with a single click. Excellent for clinician reviews or personal backup storage.

---

## 🛠️ Technical Stack

- **Client Framework**: React 19 SPA inside a modern [Vite](https://vite.dev/) bundler.
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) utility framework delivering high-density, eye-safe layouts.
- **Icons**: SVG-based vector layout via [Lucide React](https://lucide.dev/).
- **Charts**: [Recharts](https://recharts.org/) for highly performant and accessible 7-day visual reporting.
- **Backend Runtime**: [Express.js](https://expressjs.com/) on Node.js.
- **AI Core**: Prioritizes **Groq API** (`llama-3.2-11b-vision-preview`) when `GROQ_API_KEY` is provided, or seamlessly falls back to **Google Gemini SDK** (`gemini-3.5-flash`) if `GEMINI_API_KEY` is active.
- **Database Adapters**: Dual-mode hybrid engine supporting [Mongoose (MongoDB Atlas)](https://mongoosejs.com/) and [Local JSON Files](https://www.json.org/) with synchronous fallbacks.

---

## ⚙️ How It Works (System Architecture)

```
                       +----------------------------+
                       |     React Client (SPA)     |
                       +--------------+-------------+
                                      |
                     REST APIs (Port 3000, JSON payload)
                                      v
                       +--------------+-------------+
                       |    Express.js Backend      |
                       +-------+--------------+-----+
                               |              |
           Dual AI Complete    |              | Connects to DB
        (Groq Vision OR Gemini)|              |
                               v              v
               +---------------+--+   +-------+--------------------+
               | Groq Llama 3.2  |   | MongoDB Atlas (Mongoose)   |
               | or Gemini Flash  |   |            OR              |
               +------------------+   | Local JSON Files Fallback  |
                                      +----------------------------+
```

---

## 💾 Database Architecture & Fallback Engine

HealthTracker is designed for high accessibility. If a MongoDB cloud database isn't provided, the backend **automatically** boots into local-storage mode, reading and writing files inside `/data/*.json` safely.

### Automatic Fallback Rules:
1. **Cloud Mode Enabled**: The backend detects `MONGODB_URI` environment parameters, establishes connections, and coordinates data storage using strict Mongoose database schemas.
2. **Local Fallback Mode Active**: If `MONGODB_URI` is omitted or contains placeholder values, the app creates three self-contained local files:
   - `/data/users.json`: Stores user credential hashes and custom goal records.
   - `/data/meals.json`: Logs historical macro constituent food metrics.
   - `/data/water.json`: Tracks liquid logs mapped to individual accounts.

---

## 🚀 Getting Started & Local Setup

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (version 18 or higher recommended)
- [npm](https://www.npmjs.com/) package manager

### 2. Configure Environment Variables
Create a `.env` file in the root directory (using the structure defined in `.env.example`):

```env
# Optional: Provide to run completions on Groq (Llama-3.2-11b-vision-preview).
# This key is prioritized and active out-of-the-box in your container workspace!
GROQ_API_KEY="your-groq-api-key"

# Optional: Provide to run completions on Google Gemini (Gemini-3.5-flash).
# This is automatically injected by default in Google AI Studio.
GEMINI_API_KEY="your-google-gemini-api-key"

# Optional: Provide to enable Cloud MongoDB databases.
# If omitted, the application will fallback to Local JSON storage automatically.
MONGODB_URI="mongodb+srv://<username>:<password>@cluster.mongodb.net/healthtracker"
```

### 3. Installation
```bash
# Clone or locate the repository directory, then install dependencies:
npm install
```

### 4. Running the Development Server
```bash
# Starts both the Express backend API and Vite client server in parallel:
npm run dev
```
Open your browser and navigate to `http://localhost:3000` to interact with the system.

### 5. Production Build & Run
```bash
# Build static assets with Vite compilation:
npm run build

# Start the Node production server:
npm run start
```

---

## 📊 CSV Export Specifications

The application includes an industrial-grade export module on the **History** tab. This exporter parses the user's local or database record state and transforms it into RFC 4180 compliant CSV files with the following headers:

| Header Column | Description | Format / Example |
| :--- | :--- | :--- |
| `Date` | Timestamp representing when the food was logged. | `YYYY-MM-DD HH:MM` |
| `Meal Period` | Designated meal type. | `Breakfast` / `Lunch` / `Dinner` / `Snack` |
| `Summary` | Brief narrative reason/AI rationale. | `High protein breakfast` |
| `Calorie (kcal)` | Calculated energy of the entire entry. | `450` |
| `Protein (g)` | Total estimated protein in grams. | `35` |
| `Carbs (g)` | Total estimated carbohydrates in grams. | `40` |
| `Fat (g)` | Total estimated fats in grams. | `12` |
| `Ingredients` | Semicolon-separated list of recognized food items. | `2 boiled eggs (155 kcal); 1 glass milk (120 kcal)` |

---

## 📄 License

This software is distributed under the standard **MIT License**. Read `LICENSE` for more details.

---

*Crafted with 💚 by HealthTracker AI Engineering. Simplify your wellness, one plate at a time.*
