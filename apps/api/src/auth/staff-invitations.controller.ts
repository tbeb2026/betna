import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ArrayMaxSize, ArrayUnique, IsArray, IsEmail, IsIn, IsOptional, IsString, IsUUID, Length, Matches } from "class-validator";
import { AuthSessionGuard, Roles, RolesGuard } from "./guards";
import { StaffInvitationsService } from "./staff-invitations.service";

export class StaffInvitationDto {
  @IsEmail() @Length(3, 320) email!: string;
  @IsIn(["ADMIN", "VERIFIER"]) role!: "ADMIN" | "VERIFIER";
  @IsArray() @ArrayUnique() @ArrayMaxSize(100) @IsUUID("4", { each: true }) territoryIds!: string[];
  @IsOptional() @IsIn(["en", "ti"]) locale?: "en" | "ti";
}
export class AcceptStaffInvitationDto {
  @IsString() @Matches(/^[\w-]{43}$/) token!: string;
  @IsString() @Length(12, 200) password!: string;
  @IsString() @Length(1, 100) firstName!: string;
  @IsString() @Length(1, 100) lastName!: string;
}

export class StaffInvitationListDto {
  @IsOptional() @IsUUID() cursor?: string;
}

@Controller("admin/staff")
@UseGuards(AuthSessionGuard, RolesGuard)
@Roles("ADMIN")
export class StaffInvitationsController {
  constructor(private readonly invitations: StaffInvitationsService) {}
  @Get("invitations") list(@Query() query: StaffInvitationListDto) { return this.invitations.list(query.cursor); }
  @Get("territories") territories() { return this.invitations.territories(); }
  @Post("invitations") invite(@Req() req: { session: { userId: string } }, @Body() input: StaffInvitationDto) {
    return this.invitations.invite(req.session.userId, input);
  }
  @Post("invitations/:id/revoke") revoke(@Req() req: { session: { userId: string } }, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.invitations.revoke(req.session.userId, id);
  }
}

@Controller("auth/staff")
export class StaffInvitationAcceptanceController {
  constructor(private readonly invitations: StaffInvitationsService) {}
  @Post("accept-invitation") accept(@Body() input: AcceptStaffInvitationDto) { return this.invitations.accept(input); }
}
