import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule],
  template: `<div><h2>Profil de l'organisateur</h2></div>`
})
export class ProfileComponent {}
