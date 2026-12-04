import { Module } from "@nestjs/common";
import { ChatPilotModule } from "./chatpilot.module.js";

@Module({
  imports: [ChatPilotModule.forRootAsync()],
})
export class AppModule {}
