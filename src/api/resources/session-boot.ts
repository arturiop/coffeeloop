import { logger } from "@/server";
import { type Request, type Response, type NextFunction } from "express";

export default class SessionBoot {
    public static logSession = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
        const log = {
            event: "session-boot",
            tstmp: new Date().toISOString(),
            ip: req.headers["x-forwarded-for"]?.toString().split(",")[0] || req.socket.remoteAddress,
            userAgent: req.headers["user-agent"],
        };
        logger.info(log, "Client session");
        res.sendStatus(204);
    };
}
