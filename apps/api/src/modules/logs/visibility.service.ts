import { Injectable } from '@nestjs/common';
import { PlaceLookupService } from '../places/place-lookup.service.js';
import { UsersService } from '../users/users.service.js';
import type { Visible } from './logs.repository.js';

/** What anyone may see, as sub-queries. Users and places each say what is theirs. */
@Injectable()
export class VisibilityService {
  constructor(
    private readonly users: UsersService,
    private readonly places: PlaceLookupService,
  ) {}

  current(): Visible {
    return { authorIds: this.users.publicAuthorIds(), ...this.places.shownIds() };
  }
}
