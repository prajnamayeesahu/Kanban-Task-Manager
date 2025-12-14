import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddColumn } from './add-column';

describe('AddColumn', () => {
  let component: AddColumn;
  let fixture: ComponentFixture<AddColumn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddColumn]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddColumn);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
