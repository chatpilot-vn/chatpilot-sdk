import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { Catch } from "@nestjs/common";
import { ChatPilotAPIError } from "@chatpilot/sdk";
import type { Response } from "express";

@Catch(ChatPilotAPIError)
export class ChatPilotExceptionFilter implements ExceptionFilter {
  catch(error: ChatPilotAPIError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    response.status(error.status).json({
      error: error.name,
      message: error.message,
    });
  }
}
