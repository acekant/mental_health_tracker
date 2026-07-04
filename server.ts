import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import dotenv from 'dotenv';
import mongoose, { Schema } from 'mongoose';
import { GoogleGenAI, Type } from '@google/genai';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' })); // support large image payloads

// -------------------------------------------------------------
// DATABASE SETUP (MongoDB with Local JSON Fallback)
// -------------------------------------------------------------
let useMongo = false;
const DATA_DIR = path.join(__dirname, 'data');

// Ensure local data directory exists for JSON storage fallback
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const LOCAL_USERS_FILE = path.join(DATA_DIR, 'users.json');
const LOCAL_MEALS_FILE = path.join(DATA_DIR, 'meals.json');
const LOCAL_WATER_FILE = path.join(DATA_DIR, 'water.json');

// Mongoose Schemas (used if MONGODB_URI is provided)
const UserSchema = new Schema({
  name: { type: String, default: 'Guest User' },
  email: { type: String, default: 'user@example.com' },
  password: { type: String, default: '' },
  goals: {
    calories: { type: Number, default: 2000 },
    protein: { type: Number, default: 130 },
    carbs: { type: Number, default: 250 },
    fat: { type: Number, default: 65 },
    water: { type: Number, default: 2500 }
  }
}, { timestamps: true });

const MealLogSchema = new Schema({
  userId: { type: String, default: 'default_user' },
  mealType: { type: String, required: true },
  photoUrl: { type: String, default: '' },
  briefReasoning: { type: String, default: '' },
  totalMacros: {
    calories: { type: Number, required: true },
    protein: { type: Number, required: true },
    carbs: { type: Number, required: true },
    fat: { type: Number, required: true }
  },
  items: [{
    name: { type: String, required: true },
    calories: { type: Number, required: true },
    protein: { type: Number, required: true },
    carbs: { type: Number, required: true },
    fat: { type: Number, required: true },
    confidence: { type: Number, required: true }
  }],
  loggedAt: { type: Date, default: Date.now }
}, { timestamps: true });

const WaterLogSchema = new Schema({
  userId: { type: String, default: 'default_user' },
  amountMl: { type: Number, required: true },
  loggedAt: { type: Date, default: Date.now }
}, { timestamps: true });

// Models
let UserModel: mongoose.Model<any>;
let MealLogModel: mongoose.Model<any>;
let WaterLogModel: mongoose.Model<any>;

async function initDatabase() {
  const mongoUri = process.env.MONGODB_URI;
  if (mongoUri && mongoUri !== 'mongodb+srv://...') {
    try {
      mongoose.set('strictQuery', false);
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
      console.log('🟢 Successfully connected to MongoDB Atlas!');
      useMongo = true;
      
      UserModel = mongoose.model('User', UserSchema);
      MealLogModel = mongoose.model('MealLog', MealLogSchema);
      WaterLogModel = mongoose.model('WaterLog', WaterLogSchema);
    } catch (err) {
      console.error('🔴 MongoDB connection failed. Falling back to Local JSON Files:', err);
      useMongo = false;
    }
  } else {
    console.log('ℹ️ No MONGODB_URI found or contains placeholder. Running in Local JSON File database mode.');
    useMongo = false;
  }
}

// Helper: Read Local JSON File safely
function readLocalJson(filePath: string, defaultData: any): any {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2));
    return defaultData;
  }
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (e) {
    console.error(`Error reading file ${filePath}:`, e);
    return defaultData;
  }
}

// Helper: Write Local JSON File safely
function writeLocalJson(filePath: string, data: any) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error(`Error writing file ${filePath}:`, e);
  }
}

// -------------------------------------------------------------
// UNIFIED DATA ADAPTER FUNCTIONS
// -------------------------------------------------------------
const DEFAULT_USER = {
  id: 'default_user',
  name: 'Guest User',
  email: 'dkuarya@gmail.com',
  goals: {
    calories: 2000,
    protein: 130,
    carbs: 250,
    fat: 65,
    water: 2500
  }
};

async function dbGetUser(email: string = 'dkuarya@gmail.com'): Promise<any> {
  if (useMongo) {
    let user = await UserModel.findOne({ email });
    if (!user) {
      user = await UserModel.create({
        name: 'Guest User',
        email,
        password: '',
        goals: DEFAULT_USER.goals
      });
    }
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      goals: user.goals
    };
  } else {
    const users = readLocalJson(LOCAL_USERS_FILE, [DEFAULT_USER]);
    let user = users.find((u: any) => u.email === email);
    if (!user) {
      user = {
        id: 'user_' + Math.random().toString(36).substring(2, 11),
        name: 'Guest User',
        email,
        password: '',
        goals: DEFAULT_USER.goals
      };
      users.push(user);
      writeLocalJson(LOCAL_USERS_FILE, users);
    }
    return user;
  }
}

async function dbUpdateUser(email: string, goals: any, name: string): Promise<any> {
  if (useMongo) {
    const user = await UserModel.findOneAndUpdate(
      { email },
      { name, goals },
      { new: true, upsert: true }
    );
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      goals: user.goals
    };
  } else {
    const users = readLocalJson(LOCAL_USERS_FILE, [DEFAULT_USER]);
    let idx = users.findIndex((u: any) => u.email === email);
    if (idx === -1) {
      const newUser = {
        id: 'user_' + Math.random().toString(36).substring(2, 11),
        name,
        email,
        password: '',
        goals
      };
      users.push(newUser);
      writeLocalJson(LOCAL_USERS_FILE, users);
      return newUser;
    } else {
      users[idx].name = name;
      users[idx].goals = { ...users[idx].goals, ...goals };
      writeLocalJson(LOCAL_USERS_FILE, users);
      return users[idx];
    }
  }
}

async function dbGetMeals(email: string = 'dkuarya@gmail.com'): Promise<any[]> {
  if (useMongo) {
    const meals = await MealLogModel.find({ userId: email }).sort({ loggedAt: -1 });
    return meals.map(m => ({
      id: m._id.toString(),
      mealType: m.mealType,
      photoUrl: m.photoUrl,
      briefReasoning: m.briefReasoning,
      totalMacros: m.totalMacros,
      items: m.items,
      loggedAt: m.loggedAt.toISOString()
    }));
  } else {
    const meals = readLocalJson(LOCAL_MEALS_FILE, []);
    const filtered = meals.filter((m: any) => m.userId === email);
    return filtered.sort((a: any, b: any) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());
  }
}

async function dbAddMeal(mealData: any, email: string = 'dkuarya@gmail.com'): Promise<any> {
  const loggedAt = mealData.loggedAt || new Date().toISOString();
  if (useMongo) {
    const meal = await MealLogModel.create({
      userId: email,
      mealType: mealData.mealType,
      photoUrl: mealData.photoUrl || '',
      briefReasoning: mealData.briefReasoning || '',
      totalMacros: mealData.totalMacros,
      items: mealData.items,
      loggedAt: new Date(loggedAt)
    });
    return {
      id: meal._id.toString(),
      mealType: meal.mealType,
      photoUrl: meal.photoUrl,
      briefReasoning: meal.briefReasoning,
      totalMacros: meal.totalMacros,
      items: meal.items,
      loggedAt: meal.loggedAt.toISOString()
    };
  } else {
    const meals = readLocalJson(LOCAL_MEALS_FILE, []);
    const newMeal = {
      id: 'meal_' + Math.random().toString(36).substring(2, 11),
      userId: email,
      mealType: mealData.mealType,
      photoUrl: mealData.photoUrl || '',
      briefReasoning: mealData.briefReasoning || '',
      totalMacros: mealData.totalMacros,
      items: mealData.items,
      loggedAt
    };
    meals.push(newMeal);
    writeLocalJson(LOCAL_MEALS_FILE, meals);
    return newMeal;
  }
}

async function dbDeleteMeal(id: string): Promise<boolean> {
  if (useMongo) {
    try {
      const queryId = mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : id;
      const res = await MealLogModel.deleteOne({ _id: queryId });
      return res.deletedCount > 0;
    } catch (e) {
      console.error('Error deleting meal from Mongo:', e);
      return false;
    }
  } else {
    const meals = readLocalJson(LOCAL_MEALS_FILE, []);
    const filtered = meals.filter((m: any) => m.id !== id);
    if (meals.length !== filtered.length) {
      writeLocalJson(LOCAL_MEALS_FILE, filtered);
      return true;
    }
    return false;
  }
}

async function dbGetWaterLogs(email: string = 'dkuarya@gmail.com'): Promise<any[]> {
  if (useMongo) {
    const logs = await WaterLogModel.find({ userId: email }).sort({ loggedAt: -1 });
    return logs.map(l => ({
      id: l._id.toString(),
      amountMl: l.amountMl,
      loggedAt: l.loggedAt.toISOString()
    }));
  } else {
    const logs = readLocalJson(LOCAL_WATER_FILE, []);
    const filtered = logs.filter((l: any) => l.userId === email);
    return filtered.sort((a: any, b: any) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());
  }
}

async function dbAddWaterLog(amountMl: number, loggedAt?: string, email: string = 'dkuarya@gmail.com'): Promise<any> {
  const dateStr = loggedAt || new Date().toISOString();
  if (useMongo) {
    const log = await WaterLogModel.create({
      userId: email,
      amountMl,
      loggedAt: new Date(dateStr)
    });
    return {
      id: log._id.toString(),
      amountMl: log.amountMl,
      loggedAt: log.loggedAt.toISOString()
    };
  } else {
    const logs = readLocalJson(LOCAL_WATER_FILE, []);
    const newLog = {
      id: 'water_' + Math.random().toString(36).substring(2, 11),
      userId: email,
      amountMl,
      loggedAt: dateStr
    };
    logs.push(newLog);
    writeLocalJson(LOCAL_WATER_FILE, logs);
    return newLog;
  }
}

async function dbDeleteWaterLog(id: string): Promise<boolean> {
  if (useMongo) {
    try {
      const queryId = mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : id;
      const res = await WaterLogModel.deleteOne({ _id: queryId });
      return res.deletedCount > 0;
    } catch (e) {
      console.error('Error deleting water log from Mongo:', e);
      return false;
    }
  } else {
    const logs = readLocalJson(LOCAL_WATER_FILE, []);
    const filtered = logs.filter((l: any) => l.id !== id);
    if (logs.length !== filtered.length) {
      writeLocalJson(LOCAL_WATER_FILE, filtered);
      return true;
    }
    return false;
  }
}

// Initialize database
initDatabase();

// -------------------------------------------------------------
// GROQ AI INTEGRATION
// -------------------------------------------------------------
async function callGroq(prompt: string, base64Image?: string, mimeType?: string): Promise<any> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY environment variable is not set.');
  }

  const messages: any[] = [];
  if (base64Image && mimeType) {
    messages.push({
      role: 'user',
      content: [
        {
          type: 'text',
          text: prompt
        },
        {
          type: 'image_url',
          image_url: {
            url: `data:${mimeType};base64,${base64Image}`
          }
        }
      ]
    });
  } else {
    messages.push({
      role: 'user',
      content: prompt
    });
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'qwen/qwen3.6-27b',
      messages,
      temperature: 0.2,
      response_format: {
        type: 'json_object'
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Groq API error (status ${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Groq API returned an empty message content.');
  }

  return parseJSONSafely(content);
}

// -------------------------------------------------------------
// AWS BEDROCK INTEGRATION
// -------------------------------------------------------------
let bedrockClient: BedrockRuntimeClient | null = null;

function getBedrockClient(): BedrockRuntimeClient {
  if (!bedrockClient) {
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    if (!accessKeyId || !secretAccessKey) {
      throw new Error('AWS Bedrock credentials (AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY) are required.');
    }
    bedrockClient = new BedrockRuntimeClient({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId,
        secretAccessKey
      }
    });
  }
  return bedrockClient;
}

async function callBedrock(prompt: string, base64Image?: string, mimeType?: string): Promise<any> {
  const client = getBedrockClient();
  const modelId = process.env.AWS_BEDROCK_MODEL_ID || 'us.anthropic.claude-3-5-sonnet-20241022-v2:0';

  let messages: any[] = [];
  if (base64Image && mimeType) {
    const format = mimeType.includes('png') ? 'png' : mimeType.includes('gif') ? 'gif' : mimeType.includes('webp') ? 'webp' : 'jpeg';
    messages.push({
      role: 'user',
      content: [
        {
          text: prompt
        },
        {
          image: {
            format,
            source: {
              bytes: Buffer.from(base64Image, 'base64')
            }
          }
        }
      ]
    });
  } else {
    messages.push({
      role: 'user',
      content: [
        {
          text: prompt
        }
      ]
    });
  }

  const command = new ConverseCommand({
    modelId,
    messages,
    inferenceConfig: {
      temperature: 0.2,
      maxTokens: 2000
    }
  });

  const response = await client.send(command);
  const content = response.output?.message?.content?.[0]?.text;
  if (!content) {
    throw new Error('AWS Bedrock returned an empty response.');
  }

  return parseJSONSafely(content);
}

function parseJSONSafely(text: string): any {
  let clean = text.trim();
  if (clean.startsWith('```')) {
    clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  return JSON.parse(clean.trim());
}

function sanitizeMealResponse(parsedData: any): {
  briefReasoning: string;
  totalMacros: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  detectedItems: Array<{
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    confidence: number;
  }>;
  confidenceScore: number;
} {
  const data = parsedData || {};
  
  // Extract brief reasoning
  const briefReasoning = data.briefReasoning || data.brief_reasoning || data.reasoning || 'Successfully analyzed meal';

  // Extract detected items
  const rawItems = data.detectedItems || data.detected_items || data.items || [];
  const detectedItems = (Array.isArray(rawItems) ? rawItems : []).map((it: any) => {
    return {
      name: String(it?.name || it?.food || 'Food item'),
      calories: Math.round(Number(it?.calories ?? it?.cal ?? 0)),
      protein: Math.round(Number(it?.protein ?? it?.prot ?? it?.g_protein ?? 0)),
      carbs: Math.round(Number(it?.carbs ?? it?.carb ?? it?.g_carbs ?? 0)),
      fat: Math.round(Number(it?.fat ?? it?.g_fat ?? 0)),
      confidence: Math.round(Number(it?.confidence ?? 95))
    };
  });

  // Extract total macros, or compute them as a fallback from items!
  let totalMacros = {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0
  };

  const rawTotal = data.totalMacros || data.total_macros || data.totals || data.total || {};
  if (rawTotal.calories !== undefined || rawTotal.protein !== undefined || rawTotal.carbs !== undefined || rawTotal.fat !== undefined) {
    totalMacros.calories = Math.round(Number(rawTotal.calories ?? rawTotal.cal ?? 0));
    totalMacros.protein = Math.round(Number(rawTotal.protein ?? rawTotal.prot ?? 0));
    totalMacros.carbs = Math.round(Number(rawTotal.carbs ?? rawTotal.carb ?? 0));
    totalMacros.fat = Math.round(Number(rawTotal.fat ?? rawTotal.g_fat ?? 0));
  } else {
    // Compute total macros if they were not specified in the root but items are present
    detectedItems.forEach(it => {
      totalMacros.calories += it.calories;
      totalMacros.protein += it.protein;
      totalMacros.carbs += it.carbs;
      totalMacros.fat += it.fat;
    });
  }

  const confidenceScore = Math.round(Number(data.confidenceScore || data.confidence_score || data.confidence || 90));

  return {
    briefReasoning,
    totalMacros,
    detectedItems,
    confidenceScore
  };
}

// -------------------------------------------------------------
// GEMINI AI INTEGRATION
// -------------------------------------------------------------
// Lazy initialization of Gemini client to avoid crashes if API Key is missing
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required for scanning meals');
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Schema representation matching @google/genai guidelines
const geminiResponseSchema = {
  type: Type.OBJECT,
  properties: {
    briefReasoning: {
      type: Type.STRING,
      description: "A single sentence summary describing what you identified in the meal."
    },
    detectedItems: {
      type: Type.ARRAY,
      description: "The list of distinct food items detected in the image.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Clear, simple name of the food item." },
          calories: { type: Type.INTEGER, description: "Estimated calories in kilocalories (kcal)." },
          protein: { type: Type.INTEGER, description: "Estimated protein content in grams." },
          carbs: { type: Type.INTEGER, description: "Estimated carbohydrates in grams." },
          fat: { type: Type.INTEGER, description: "Estimated fat in grams." },
          confidence: { type: Type.INTEGER, description: "Your identification confidence score between 0 and 100." }
        },
        required: ["name", "calories", "protein", "carbs", "fat", "confidence"]
      }
    },
    totalMacros: {
      type: Type.OBJECT,
      properties: {
        calories: { type: Type.INTEGER, description: "Total estimated calories in kcal for the entire plate." },
        protein: { type: Type.INTEGER, description: "Total estimated protein in grams for the entire plate." },
        carbs: { type: Type.INTEGER, description: "Total estimated carbohydrates in grams for the entire plate." },
        fat: { type: Type.INTEGER, description: "Total estimated fat in grams for the entire plate." }
      },
      required: ["calories", "protein", "carbs", "fat"]
    },
    confidenceScore: {
      type: Type.INTEGER,
      description: "Overall plate scanner confidence score (0-100) based on image clarity."
    }
  },
  required: ["detectedItems", "totalMacros", "confidenceScore", "briefReasoning"]
};

// -------------------------------------------------------------
// EXPRESS API ROUTE HANDLERS
// -------------------------------------------------------------

// Helper to extract email from headers or fallback
function getReqUserEmail(req: express.Request): string {
  return (req.headers['x-user-email'] as string) || 'dkuarya@gmail.com';
}

// AUTH: SIGNUP
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'All fields (name, email, password) are required.' });
    }

    const emailLower = email.toLowerCase().trim();

    if (useMongo) {
      const existing = await UserModel.findOne({ email: emailLower });
      if (existing) {
        return res.status(400).json({ error: 'User with this email already exists.' });
      }
      const user = await UserModel.create({
        name,
        email: emailLower,
        password,
        goals: DEFAULT_USER.goals
      });
      return res.status(201).json({
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        goals: user.goals
      });
    } else {
      const users = readLocalJson(LOCAL_USERS_FILE, [DEFAULT_USER]);
      const existing = users.find((u: any) => u.email === emailLower);
      if (existing) {
        return res.status(400).json({ error: 'User with this email already exists.' });
      }
      const newUser = {
        id: 'user_' + Math.random().toString(36).substring(2, 11),
        name,
        email: emailLower,
        password,
        goals: DEFAULT_USER.goals
      };
      users.push(newUser);
      writeLocalJson(LOCAL_USERS_FILE, users);
      return res.status(201).json({
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        goals: newUser.goals
      });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// AUTH: LOGIN
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const emailLower = email.toLowerCase().trim();

    if (useMongo) {
      const user = await UserModel.findOne({ email: emailLower });
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      if (user.password && user.password !== password) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      return res.json({
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        goals: user.goals
      });
    } else {
      const users = readLocalJson(LOCAL_USERS_FILE, [DEFAULT_USER]);
      const user = users.find((u: any) => u.email === emailLower);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      if (user.password && user.password !== password) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      return res.json({
        id: user.id,
        name: user.name,
        email: user.email,
        goals: user.goals
      });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// API Status Details
app.get('/api/status', async (req, res) => {
  const hasGeminiKey = !!process.env.GEMINI_API_KEY;
  const hasGroqKey = !!process.env.GROQ_API_KEY;
  const userEmail = getReqUserEmail(req);
  res.json({
    status: 'healthy',
    database: useMongo ? 'mongodb_atlas' : 'local_json_files',
    geminiActive: hasGeminiKey,
    groqActive: hasGroqKey,
    userEmail
  });
});

// GET user goals
app.get('/api/user', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const user = await dbGetUser(email);
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE user goals
app.put('/api/user', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const { name, goals } = req.body;
    const updated = await dbUpdateUser(email, goals, name);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET meal history
app.get('/api/meals', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const meals = await dbGetMeals(email);
    res.json(meals);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE a meal log
app.delete('/api/meals/:id', async (req, res) => {
  try {
    const success = await dbDeleteMeal(req.params.id);
    if (success) {
      res.json({ success: true, message: 'Meal log deleted successfully' });
    } else {
      res.status(404).json({ success: false, message: 'Meal log not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ADD meal manually
app.post('/api/meals/manual', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const { mealType, totalMacros, items, briefReasoning, loggedAt, photoUrl } = req.body;
    if (!mealType || !totalMacros) {
      return res.status(400).json({ error: 'Missing mealType or totalMacros' });
    }
    const loggedAtTime = loggedAt || new Date().toISOString();
    const addedMeal = await dbAddMeal({
      mealType,
      photoUrl: photoUrl || '', 
      briefReasoning: briefReasoning || 'Manually logged meal',
      totalMacros,
      items: items || [{
        name: 'Logged Meal',
        calories: totalMacros.calories,
        protein: totalMacros.protein,
        carbs: totalMacros.carbs,
        fat: totalMacros.fat,
        confidence: 100
      }],
      loggedAt: loggedAtTime
    }, email);
    res.status(201).json(addedMeal);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// SCAN meal using Gemini API or Groq as fallback (with Base64 Image)
app.post('/api/meals/scan', async (req, res) => {
  try {
    const { image, mimeType, mealType } = req.body;
    if (!image || !mimeType || !mealType) {
       return res.status(400).json({ error: 'image, mimeType, and mealType are required.' });
    }

    const hasGeminiKey = !!process.env.GEMINI_API_KEY;
    const hasGroqKey = !!process.env.GROQ_API_KEY;

    let scanError: any = null;

    if (hasGeminiKey) {
      try {
        console.log('🤖 Utilizing Gemini (Primary) for Plate Scan...');
        const ai = getGeminiClient();

        const imagePart = {
          inlineData: {
            data: image,
            mimeType
          }
        };

        const promptText = `You are a professional dietitian and food scan AI.
Analyze the food visible in this image.
1. Identify all distinct food items.
2. Estimate the serving size and calculate the nutritional metrics (calories, protein in g, carbs in g, fat in g) for each item.
3. Sum them to estimate the total macros for the entire meal.
4. Calculate a confidence score (0 to 100) based on image visibility and clarity.
5. Produce a friendly, short briefReasoning sentence.

Be realistic with your estimations based on typical plates. Always respond in valid JSON matching the exact schema provided.`;

        const textPart = { text: promptText };

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: { parts: [imagePart, textPart] },
          config: {
            responseMimeType: 'application/json',
            responseSchema: geminiResponseSchema,
            temperature: 0.2
          }
        });

        const resultText = response.text;
        if (!resultText) {
          throw new Error('Gemini scanner returned an empty response.');
        }

        const parsedData = JSON.parse(resultText.trim());
        const photoUrl = `data:${mimeType};base64,${image}`;
        
        return res.status(200).json({
          mealType,
          photoUrl,
          briefReasoning: parsedData.briefReasoning,
          totalMacros: parsedData.totalMacros,
          items: parsedData.detectedItems,
          confidenceScore: parsedData.confidenceScore || 95
        });
      } catch (err: any) {
        console.warn('⚠️ Gemini scan failed, trying Groq fallback... Error:', err.message || err);
        scanError = err;
      }
    }

    // Fallback to Groq if configured
    if (hasGroqKey) {
      try {
        console.log('🤖 Utilizing Groq (Fallback) for Plate Scan...');
        const promptText = `You are a professional dietitian and food scan AI.
Analyze the food visible in this image.
1. Identify all distinct food items.
2. Estimate the serving size and calculate the nutritional metrics (calories, protein in g, carbs in g, fat in g) for each item.
3. Sum them to estimate the total macros for the entire meal.
4. Calculate a confidence score (0 to 100) based on image visibility and clarity.
5. Produce a friendly, short briefReasoning sentence.

You MUST respond in valid JSON matching this exact schema:
{
  "briefReasoning": "A single sentence summary describing what you identified in the meal.",
  "detectedItems": [
    {
      "name": "Clear, simple name of the food item.",
      "calories": 150,
      "protein": 10,
      "carbs": 20,
      "fat": 5,
      "confidence": 95
    }
  ],
  "totalMacros": {
    "calories": 150,
    "protein": 10,
    "carbs": 20,
    "fat": 5
  },
  "confidenceScore": 90
}`;
        const rawData = await callGroq(promptText, image, mimeType);
        const parsedData = sanitizeMealResponse(rawData);
        const photoUrl = `data:${mimeType};base64,${image}`;
        return res.status(200).json({
          mealType,
          photoUrl,
          briefReasoning: parsedData.briefReasoning,
          totalMacros: parsedData.totalMacros,
          items: parsedData.detectedItems,
          confidenceScore: parsedData.confidenceScore || 90
        });
      } catch (err: any) {
        console.error('⚠️ Groq fallback scan failed:', err.message || err);
        throw new Error(`Both primary (Gemini) and fallback (Groq) scan engines failed. Gemini error: ${scanError?.message || 'Not tried'}. Groq error: ${err.message}`);
      }
    }

    // If neither succeeded/was configured
    if (scanError) {
      throw scanError;
    } else {
      throw new Error('No AI scanner is active or configured. Please set GEMINI_API_KEY or GROQ_API_KEY.');
    }
  } catch (err: any) {
    console.error('Scanning error:', err);
    res.status(500).json({ error: err.message || 'Error occurred while scanning the meal.' });
  }
});

// ANALYZE natural language food description text using Gemini API with Groq as fallback
app.post('/api/meals/analyze-text', async (req, res) => {
  try {
    const { text, mealType } = req.body;
    if (!text || !mealType) {
      return res.status(400).json({ error: 'Both text and mealType are required.' });
    }

    const hasGeminiKey = !!process.env.GEMINI_API_KEY;
    const hasGroqKey = !!process.env.GROQ_API_KEY;

    let analyzeError: any = null;

    if (hasGeminiKey) {
      try {
        console.log('🤖 Utilizing Gemini (Primary) for Text Analysis...');
        const ai = getGeminiClient();

        const promptText = `You are a professional nutrition expert.
The user has logged a meal by describing what they ate in plain text: "${text}".
Analyze this meal:
1. Identify all distinct food items with estimated weights or portions.
2. Estimate the nutrients (calories, protein in grams, carbs in grams, fat in grams) for each item.
3. Sum them to calculate the total macros for the entire meal.
4. Estimate a confidence score (0 to 100) based on how specific the description is (specific items like "150g boiled egg" is 95+, vague descriptors like "some snack" is lower).
5. Produce a friendly, short, informative briefReasoning sentence.

Be realistic with your estimates based on high-quality nutrient databases. Always respond in valid JSON matching the exact schema provided.`;

        const textPart = { text: promptText };

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: { parts: [textPart] },
          config: {
            responseMimeType: 'application/json',
            responseSchema: geminiResponseSchema,
            temperature: 0.1
          }
        });

        const resultText = response.text;
        if (!resultText) {
          throw new Error('Gemini text analyzer returned an empty response.');
        }

        const parsedData = JSON.parse(resultText.trim());

        return res.status(200).json({
          mealType,
          photoUrl: '', // no photo for text queries
          briefReasoning: parsedData.briefReasoning,
          totalMacros: parsedData.totalMacros,
          items: parsedData.detectedItems,
          confidenceScore: parsedData.confidenceScore || 90
        });
      } catch (err: any) {
        console.warn('⚠️ Gemini text analysis failed, trying Groq fallback... Error:', err.message || err);
        analyzeError = err;
      }
    }

    // Fallback to Groq if configured
    if (hasGroqKey) {
      try {
        console.log('🤖 Utilizing Groq (Fallback) for Text Analysis...');
        const promptText = `You are a professional nutrition expert.
The user has logged a meal by describing what they ate in plain text: "${text}".
Analyze this meal:
1. Identify all distinct food items with estimated weights or portions.
2. Estimate the nutrients (calories, protein in grams, carbs in grams, fat in grams) for each item.
3. Sum them to calculate the total macros for the entire meal.
4. Estimate a confidence score (0 to 100) based on how specific the description is.
5. Produce a friendly, short, informative briefReasoning sentence.

You MUST respond in valid JSON matching this exact schema:
{
  "briefReasoning": "A single sentence summary describing what you identified in the meal.",
  "detectedItems": [
    {
      "name": "Clear, simple name of the food item.",
      "calories": 150,
      "protein": 10,
      "carbs": 20,
      "fat": 5,
      "confidence": 95
    }
  ],
  "totalMacros": {
    "calories": 150,
    "protein": 10,
    "carbs": 20,
    "fat": 5
  },
  "confidenceScore": 90
}`;
        const rawData = await callGroq(promptText);
        const parsedData = sanitizeMealResponse(rawData);
        return res.status(200).json({
          mealType,
          photoUrl: '', // no photo for text queries
          briefReasoning: parsedData.briefReasoning,
          totalMacros: parsedData.totalMacros,
          items: parsedData.detectedItems,
          confidenceScore: parsedData.confidenceScore || 90
        });
      } catch (err: any) {
        console.error('⚠️ Groq text fallback analysis failed:', err.message || err);
        throw new Error(`Both primary (Gemini) and fallback (Groq) text analyzers failed. Gemini error: ${analyzeError?.message || 'Not tried'}. Groq error: ${err.message}`);
      }
    }

    // If neither succeeded/was configured
    if (analyzeError) {
      throw analyzeError;
    } else {
      throw new Error('No AI text analyzer is active or configured. Please set GEMINI_API_KEY or GROQ_API_KEY.');
    }
  } catch (err: any) {
    console.error('Text analysis error:', err);
    res.status(500).json({ error: err.message || 'Error occurred while analyzing the text.' });
  }
});

// GET water logs
app.get('/api/water', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const logs = await dbGetWaterLogs(email);
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// LOG water intake
app.post('/api/water', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const { amountMl, loggedAt } = req.body;
    if (!amountMl) {
      return res.status(400).json({ error: 'amountMl is required' });
    }
    const loggedAtTime = loggedAt || new Date().toISOString();
    const log = await dbAddWaterLog(amountMl, loggedAtTime, email);
    res.status(201).json(log);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE water log
app.delete('/api/water/:id', async (req, res) => {
  try {
    const success = await dbDeleteWaterLog(req.params.id);
    if (success) {
      res.json({ success: true, message: 'Water log deleted' });
    } else {
      res.status(404).json({ success: false, message: 'Water log not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET aggregated today dashboard metrics
app.get('/api/dashboard', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const user = await dbGetUser(email);
    const meals = await dbGetMeals(email);
    const waterLogs = await dbGetWaterLogs(email);

    // Filter for today in UTC/Local depending on browser date
    const todayStr = new Date().toISOString().substring(0, 10); // YYYY-MM-DD in UTC

    const todayMeals = meals.filter(m => m.loggedAt.substring(0, 10) === todayStr);
    const todayWater = waterLogs.filter(w => w.loggedAt.substring(0, 10) === todayStr);

    const totals = {
      calories: todayMeals.reduce((acc, m) => acc + (m.totalMacros.calories || 0), 0),
      protein: todayMeals.reduce((acc, m) => acc + (m.totalMacros.protein || 0), 0),
      carbs: todayMeals.reduce((acc, m) => acc + (m.totalMacros.carbs || 0), 0),
      fat: todayMeals.reduce((acc, m) => acc + (m.totalMacros.fat || 0), 0),
      water: todayWater.reduce((acc, w) => acc + (w.amountMl || 0), 0)
    };

    // Calculate logging streak: count consecutive days backwards with at least one log (meal or water)
    const activeDates = new Set<string>();
    meals.forEach(m => activeDates.add(m.loggedAt.substring(0, 10)));
    waterLogs.forEach(w => activeDates.add(w.loggedAt.substring(0, 10)));

    let streak = 0;
    const checkDate = new Date();
    
    // Check consecutive days starting today
    while (true) {
      const dateStr = checkDate.toISOString().substring(0, 10);
      if (activeDates.has(dateStr)) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        // If streak is 0, let's check if they logged yesterday instead (in case today is early)
        if (streak === 0) {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = yesterday.toISOString().substring(0, 10);
          if (activeDates.has(yesterdayStr)) {
            streak = 1;
            checkDate.setDate(yesterday.getDate() - 1);
            while (true) {
              const prevDateStr = checkDate.toISOString().substring(0, 10);
              if (activeDates.has(prevDateStr)) {
                streak++;
                checkDate.setDate(checkDate.getDate() - 1);
              } else {
                break;
              }
            }
          }
        }
        break;
      }
    }

    res.json({
      user,
      totals,
      goals: user.goals,
      streak,
      mealsCountToday: todayMeals.length,
      waterLogsTodayCount: todayWater.length
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET historical analytics data (past 7 days)
app.get('/api/analytics', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const meals = await dbGetMeals(email);
    const waterLogs = await dbGetWaterLogs(email);

    // Group logs for the last 7 days
    const chartData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().substring(0, 10); // YYYY-MM-DD
      const label = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

      const dayMeals = meals.filter(m => m.loggedAt.substring(0, 10) === dateStr);
      const dayWater = waterLogs.filter(w => w.loggedAt.substring(0, 10) === dateStr);

      const cal = dayMeals.reduce((sum, m) => sum + (m.totalMacros.calories || 0), 0);
      const prot = dayMeals.reduce((sum, m) => sum + (m.totalMacros.protein || 0), 0);
      const carb = dayMeals.reduce((sum, m) => sum + (m.totalMacros.carbs || 0), 0);
      const fat = dayMeals.reduce((sum, m) => sum + (m.totalMacros.fat || 0), 0);
      const wat = dayWater.reduce((sum, w) => sum + (w.amountMl || 0), 0);

      chartData.push({
        date: dateStr,
        label,
        calories: cal,
        protein: prot,
        carbs: carb,
        fat: fat,
        water: wat
      });
    }

    res.json(chartData);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET Download Data as CSV
app.get('/api/export', async (req, res) => {
  try {
    const email = getReqUserEmail(req);
    const meals = await dbGetMeals(email);
    const water = await dbGetWaterLogs(email);
    const user = await dbGetUser(email);

    let csvContent = 'HEALTH TRACKER PORTABLE DATA EXPORT\n';
    csvContent += `Generated For: ${user.name} (${user.email})\n`;
    csvContent += `Generated At: ${new Date().toISOString()}\n\n`;

    // Meals section
    csvContent += '--- MEAL LOGS ---\n';
    csvContent += 'ID,Date,Meal Type,Total Calories (kcal),Protein (g),Carbs (g),Fat (g),Brief Description,Food Items List\n';
    
    meals.forEach(m => {
      const itemsStr = m.items.map((it: any) => `${it.name} (${it.calories}kcal)`).join('; ');
      csvContent += `"${m.id}","${m.loggedAt}","${m.mealType}",${m.totalMacros.calories},${m.totalMacros.protein},${m.totalMacros.carbs},${m.totalMacros.fat},"${m.briefReasoning.replace(/"/g, '""')}","${itemsStr.replace(/"/g, '""')}"\n`;
    });

    csvContent += '\n--- WATER INTAKE LOGS ---\n';
    csvContent += 'ID,Date,Volume (ml)\n';

    water.forEach(w => {
      csvContent += `"${w.id}","${w.loggedAt}",${w.amountMl}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=healthtracker_data.csv');
    res.send(csvContent);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// PRODUCTION STATIC FILE SERVING
// -------------------------------------------------------------
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
}

// Start server on appropriate port
const PORT = Number(process.env.PORT) || (process.env.NODE_ENV === 'production' ? 3000 : 3001);
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server is running on port ${PORT} (${process.env.NODE_ENV || 'development'} mode)`);
});
