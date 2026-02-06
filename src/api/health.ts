import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import express, { type Request, type Response, type Router } from "express";
import { z } from "zod";

import { createApiResponse } from "@/_docs/openAPIResponseBuilders";
import { ServiceResponse } from "@/core/models/serviceResponse";

export const healthRegistry = new OpenAPIRegistry();
export const healthRouter: Router = express.Router();

healthRegistry.registerPath({
	method: "get",
	path: "/health",
	tags: ["health"],
	responses: createApiResponse(z.null(), "Success"),
});

healthRouter.get("/", (_req: Request, res: Response) => {
	const serviceResponse = ServiceResponse.success("Service is healthy", null);
	res.status(serviceResponse.statusCode).send(serviceResponse);
});
