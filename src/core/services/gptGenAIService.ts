import { type GenerateVideosParameters, GoogleGenAI, type Video } from "@google/genai";
import { sleep } from "../utils/utils";
import { logger } from "@/server";
import axios from "axios";
import path from "path";
import { pipeline } from "stream/promises";
import { Readable } from "node:stream";
import { env } from "../utils/envConfig";
import fs from "fs/promises";
import fsp from "fs";

export class GptGenAIService {
    private static instance: GptGenAIService;
    private ai: GoogleGenAI;
    private veoModel: string;
    private textModel: string;
    private useLocalLLM: boolean;

    private constructor() {
        this.useLocalLLM = env.USE_LOCAL_LLM === "true";

        this.ai = new GoogleGenAI({
            project: env.GOOGLE_CLOUD_PROJECT,
            location: env.GOOGLE_CLOUD_LOCATION,
            vertexai: env.GOOGLE_CLOUD_USE_VERTEXAI,
        });

        this.veoModel = env.GOOGLE_VEO_MODEL;
        this.textModel = env.GOOGLE_TEXT_MODEL;
    }

    public static getInstance(): GptGenAIService {
        if (!GptGenAIService.instance) {
            GptGenAIService.instance = new GptGenAIService();
        }
        return GptGenAIService.instance;
    }

    async generateVideo(prompt: string, imageBuffer?: Buffer): Promise<string> {
        if (!prompt) throw new Error("Prompt is required for video generation");

        const videoConfig: GenerateVideosParameters = {
            model: this.veoModel,
            prompt: prompt,
            config: {
                generateAudio: false,
            },
        };

        if (imageBuffer) {
            const imageObject = {
                imageBytes: imageBuffer.toString("base64"),
                mimeType: "image/jpeg",
            };

            videoConfig.image = imageObject;
        }

        logger.info(videoConfig.model, "Starting video generation");

        let operation = await this.ai.models.generateVideos(videoConfig);

        const timer = setTimeout(() => {
            if (!operation.done) {
                logger.error("Video generation timed out");
                throw new Error("Video generation timed out");
            }
        }, 1000 * 60 * 7); // 7 minutes timeout

        await sleep(10 * 1000);
        while (!operation.done) {
            await sleep(1000);
            logger.info("Waiting for video generation to complete...");
            operation = await this.ai.operations.getVideosOperation({ operation });
        }

        clearTimeout(timer);
        logger.info("Video generation completed");

        console.log("Video object:", JSON.stringify(operation.response?.raiMediaFilteredCount));

        let videoObj = operation.response?.generatedVideos?.[0]?.video as Video;

        if (!videoObj || !videoObj.videoBytes) {
            logger.error(videoObj, "No video in response");
            throw new Error("No video in response");
        }

        const objectPath = `${String(Date.now())}.mp4`;

        const finalPath = await this.saveVideoBufferToLocal(
            Buffer.from(videoObj.videoBytes, "base64"),
            objectPath
        );
        if (env.isDevelopment) {
            const my_path = path.join(process.cwd(), `${Date.now()}.mp4`);
            await this.ai.files.download({ file: videoObj, downloadPath: my_path });
        }

        return finalPath;
    }

    public static __NOT__USED__extractSongData(llmOutput: string) {
        if (typeof llmOutput !== "string") {
            throw new Error("LLM output must be a string");
        }

        const start = llmOutput.indexOf("{");
        const end = llmOutput.lastIndexOf("}");

        if (start === -1 || end === -1 || end <= start) {
            throw new Error("No valid JSON object found in LLM output");
        }

        const jsonString = llmOutput.slice(start, end + 1);

        let data;
        try {
            data = JSON.parse(jsonString);
        } catch (err) {
            console.error("JSON parse error:", err);
            throw new Error("Failed to parse JSON from LLM output");
        }

        return data;
    }

    async generateSongLyrics(prompt: string): Promise<string> {
        if (!prompt) throw new Error("Prompt are required");

        if (this.useLocalLLM) {
            return await this.askLocalAI(prompt);
        } else {
            return await this.askGemini(prompt);
        }
    }

    async askLocalAI(prompt: string): Promise<string> {
        const response = await axios.post("http://localhost:11434/api/generate", {
            model: "gemma3:4b",
            prompt: prompt,
            stream: false,
        });
        logger.info("Used LOCAL OLLAMA");

        return response.data.response;
    }

    async askGemini(prompt: string): Promise<string> {
        const result = await this.ai.models.generateContent({
            model: this.textModel,
            contents: [{ role: "user", parts: [{ text: prompt }] }],
        });

        if (!result || !result.text) {
            throw new Error("Failed to generate song lyrics");
        }

        return result.text;
    }

    async saveVideoBufferToLocal(
        videoBuffer: Buffer,
        objectPath?: string
      ) {
        const outputDir = path.join(process.cwd(), "videos");
        await fs.mkdir(outputDir, { recursive: true });
      
        const fileName = objectPath ?? `${Date.now()}.mp4`;
        const filePath = path.join(outputDir, fileName);
      
        const readable = Readable.from(videoBuffer);
        const writable = fsp.createWriteStream(filePath);
      
        await pipeline(readable, writable);
      
        return filePath;
      }

}
