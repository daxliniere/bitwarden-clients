import { inject, Injectable } from "@angular/core";
import { filter, firstValueFrom, map, Observable, switchMap } from "rxjs";

import { AccountService } from "@bitwarden/common/auth/abstractions/account.service";
import { getUserId } from "@bitwarden/common/auth/services/account.service";
import { AutofillSettingsServiceAbstraction } from "@bitwarden/common/autofill/services/autofill-settings.service";
import { CipherService } from "@bitwarden/common/vault/abstractions/cipher.service";
import { CipherType } from "@bitwarden/common/vault/enums";

export type IdentityOption = { id: string; name: string; email: string | undefined };

/** Resolves the username a new login should start with, based on the user's autofill settings. */
@Injectable({ providedIn: "root" })
export class IdentityEmailPrefillService {
  private readonly accountService = inject(AccountService);
  private readonly autofillSettingsService = inject(AutofillSettingsServiceAbstraction);
  private readonly cipherService = inject(CipherService);

  /** The active user's Identities that can be chosen, sorted by name. */
  readonly identities$: Observable<IdentityOption[]> = this.accountService.activeAccount$.pipe(
    getUserId,
    switchMap((userId) => this.cipherService.cipherViews$(userId)),
    filter((ciphers) => ciphers != null),
    map((ciphers) =>
      ciphers
        .filter((c) => c.type === CipherType.Identity && !c.isDeleted && !c.isArchived)
        .map((c) => ({ id: c.id, name: c.name, email: c.identity.email || undefined }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    ),
  );

  /**
   * The email address of the chosen Identity. `undefined` when the setting is off, no Identity is
   * chosen, or the chosen Identity is gone or has no email address.
   */
  async getEmail(): Promise<string | undefined> {
    if (!(await firstValueFrom(this.autofillSettingsService.prefillIdentityEmail$))) {
      return undefined;
    }

    const identityId = await firstValueFrom(this.autofillSettingsService.prefillIdentityId$);
    if (identityId == null) {
      return undefined;
    }

    const identities = await firstValueFrom(this.identities$);
    return identities.find((identity) => identity.id === identityId)?.email;
  }
}
