import { GoogleGenAI } from "@google/genai";
import { DailySalesSummary, Order } from '../types';

const getGeminiClient = () => {
    // Graceful check for API key
    if (!process.env.API_KEY) {
        console.warn("API Key for Gemini not found in environment variables.");
        return null;
    }
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const generateSalesAnalysis = async (orders: Order[], date: string): Promise<string> => {
    const ai = getGeminiClient();
    if (!ai) return "AI analysis unavailable (Missing API Key).";

    const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    
    // Prepare a simplified dataset for the LLM
    const itemsSold: Record<string, number> = {};
    orders.forEach(order => {
        order.items.forEach(item => {
            itemsSold[item.name] = (itemsSold[item.name] || 0) + item.quantity;
        });
    });

    const prompt = `
    Analyze the following restaurant sales data for ${date}.
    Total Revenue: ₹${totalRevenue}
    Items Sold Summary: ${JSON.stringify(itemsSold)}

    Please provide a concise, professional executive summary (max 100 words) highlighting the best-selling items, underperforming categories, and general sentiment of the day's sales for "Annapoorna Restaurant".
    Focus on insights that would help a restaurant manager.
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
        });
        return response.text || "No analysis generated.";
    } catch (error) {
        console.error("Gemini API Error:", error);
        return "Failed to generate AI analysis due to an error.";
    }
};