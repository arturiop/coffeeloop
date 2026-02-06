import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

    HOST: z.string().min(1).default("localhost"),

    PORT: z.coerce.number().int().positive().default(5050),

    LOG_LEVEL: z.string(),


    GOOGLE_CLOUD_PROJECT: z.string(),
    GOOGLE_CLOUD_LOCATION: z.string(),
    GOOGLE_CLOUD_USE_VERTEXAI: z.string().transform((value, ctx) => {
        if (value === "true") {
            return true;
        }
        if (value === "false") {
            return false;
        }
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Environment variable must be "true" or "false".',
        });
        return z.NEVER;
    }),
    GOOGLE_VEO_MODEL: z.string(),
    GOOGLE_TEXT_MODEL: z.string(),

    USE_LOCAL_LLM: z.string(),

    CORS_ORIGIN_UI: z.string().url(),
    CORS_ORIGIN_UI_DEV: z.string().url(),

    COMPOSIO_API_KEY: z.string(),

    COMMON_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(1000),
    COMMON_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(1000),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    console.error("Invalid environment variables:", parsedEnv.error.format());
    throw new Error("Invalid environment variables");
}

export const env = {
    ...parsedEnv.data,
    isDevelopment: parsedEnv.data.NODE_ENV === "development",
    isProduction: parsedEnv.data.NODE_ENV === "production",
    isTest: parsedEnv.data.NODE_ENV === "test",
};
