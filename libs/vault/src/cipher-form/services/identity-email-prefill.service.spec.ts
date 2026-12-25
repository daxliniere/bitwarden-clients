import { TestBed } from "@angular/core/testing";
import { mock } from "jest-mock-extended";
import { BehaviorSubject, of } from "rxjs";

import { AccountService } from "@bitwarden/common/auth/abstractions/account.service";
import { AutofillSettingsServiceAbstraction } from "@bitwarden/common/autofill/services/autofill-settings.service";
import { mockAccountServiceWith } from "@bitwarden/common/spec";
import { UserId } from "@bitwarden/common/types/guid";
import { CipherService } from "@bitwarden/common/vault/abstractions/cipher.service";
import { CipherType } from "@bitwarden/common/vault/enums";

import { IdentityEmailPrefillService } from "./identity-email-prefill.service";

describe("IdentityEmailPrefillService", () => {
  const identity = (id: string, overrides = {}) => ({
    id,
    name: id,
    type: CipherType.Identity,
    isDeleted: false,
    isArchived: false,
    identity: { email: `${id}@example.com` },
    ...overrides,
  });

  let enabled$: BehaviorSubject<boolean>;
  let identityId$: BehaviorSubject<string | null>;
  let service: IdentityEmailPrefillService;

  beforeEach(() => {
    enabled$ = new BehaviorSubject(true);
    identityId$ = new BehaviorSubject<string | null>("work");

    const cipherService = mock<CipherService>();
    cipherService.cipherViews$.mockReturnValue(
      of([
        identity("work"),
        identity("home"),
        identity("binned", { isDeleted: true }),
        identity("blank", { identity: { email: "" } }),
        identity("login", { type: CipherType.Login }),
      ] as any),
    );

    TestBed.configureTestingModule({
      providers: [
        { provide: CipherService, useValue: cipherService },
        { provide: AccountService, useValue: mockAccountServiceWith("user-id" as UserId) },
        {
          provide: AutofillSettingsServiceAbstraction,
          useValue: { prefillIdentityEmail$: enabled$, prefillIdentityId$: identityId$ },
        },
      ],
    });
    service = TestBed.inject(IdentityEmailPrefillService);
  });

  it("returns the chosen Identity's email", async () => {
    await expect(service.getEmail()).resolves.toBe("work@example.com");
  });

  it("returns nothing when the setting is off", async () => {
    enabled$.next(false);

    await expect(service.getEmail()).resolves.toBeUndefined();
  });

  it.each([null, "binned", "blank", "login", "missing"])(
    "returns nothing when the chosen ID is %s",
    async (id) => {
      identityId$.next(id);

      await expect(service.getEmail()).resolves.toBeUndefined();
    },
  );

  it("lists only usable Identities, sorted by name", (done) => {
    service.identities$.subscribe((identities) => {
      expect(identities.map((i) => i.id)).toEqual(["blank", "home", "work"]);
      done();
    });
  });
});
