import express, { type Request, type Response, type Router } from "express";

import cls from '@/core/services/communication'
import fs from "fs/promises";
import path from "path";
import axios from "axios";

const DATA_DIR = path.join(process.cwd(), "data", "photos");

export const agentRouter: Router = express.Router();

async function saveSlackPhotoToFS({
    slackUserId,
    channelId,
    file,
  }: {
    slackUserId: string;
    channelId: string;
    file: {
      id: string;
      name: string;
      mimetype: string;
      url_private: string;
      url_private_download?: string;
    };
  }) {
    const userDir = path.join(DATA_DIR, slackUserId, file.id);
    await fs.mkdir(userDir, { recursive: true });
  
    // 1. Определяем расширение
    const ext =
      file.mimetype === "image/png"
        ? "png"
        : file.mimetype === "image/jpeg"
        ? "jpg"
        : file.mimetype === "image/gif"
        ? "gif"
        : "bin";
  
    const imagePath = path.join(userDir, `image.${ext}`);
    const metaPath = path.join(userDir, "meta.json");
  
    // 2. Скачиваем файл из Slack
    const downloadUrl = file.url_private_download ?? file.url_private;
    const res = await axios.get(downloadUrl, {
      responseType: "arraybuffer",
      validateStatus: status => status >= 200 && status < 300,
      headers: {
        Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}`,
      },
    });
  
    const contentType = res.headers["content-type"] || "";
    if (!contentType.startsWith("image/")) {
      const preview = Buffer.from(res.data).toString("utf8").slice(0, 500);
      throw new Error(
        `Slack file download returned non-image content-type: ${contentType}. Body preview: ${preview}`
      );
    }
  
    await fs.writeFile(imagePath, Buffer.from(res.data));
  
    await fs.writeFile(
      metaPath,
      JSON.stringify(
        {
          slackUserId,
          channelId,
          fileId: file.id,
          filename: file.name,
          mimetype: file.mimetype,
          contentType,
          downloadUrl,
          savedAt: new Date().toISOString(),
        },
        null,
        2
      )
    );
  
    console.log("✅ Photo saved:", imagePath);
  }

agentRouter.post("/slack/coffeeloop", async (req: Request, res: Response) => {
    
    try {
        const { channel_id, channel_name } = req.body;

        const ch = await cls.getSlackUsersByChannel(channel_id);
        console.log('=======')
        console.log('ch', ch.length, ch)
        res.json({
          response_type: "ephemeral",
          text: "Coffee chats between teammates ☕",
        });
    } catch (error) {
        console.log('error', error)
        res.json({
          response_type: "ephemeral",
          text: "Coffee chats between teammates ☕",
        });
    }



});

agentRouter.post("/slack/events", async (req, res) => {
    const body = req.body;
  
    // 1. URL verification (обязательно при первом подключении)
    if (body.type === "url_verification") {
      return res.status(200).send(body.challenge);
    }
  
    if (body.type === "event_callback") {
      const event = body.event;
  
      if (
        event?.type === "message" &&
        event.channel_type === "im" &&
        Array.isArray(event.files)
      ) {
        for (const f of event.files) {
          if (!f.mimetype?.startsWith("image/")) continue;
      
          const file = await cls.getSlackFile(f.id);
      
          await saveSlackPhotoToFS({
            slackUserId: event.user,
            channelId: event.channel,
            file,
          });
        }
      }
    }
  
    res.sendStatus(200);
  });
   
