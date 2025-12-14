import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AssigneeManager } from './assignee-manager';

describe('AssigneeManager', () => {
  let component: AssigneeManager;
  let fixture: ComponentFixture<AssigneeManager>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AssigneeManager]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AssigneeManager);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
