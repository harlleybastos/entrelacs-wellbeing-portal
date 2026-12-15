import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models import Organization, Team, User


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_session = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    Base.metadata.create_all(bind=engine)
    session = testing_session()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def accounts(db_session):
    organization = Organization(name="Test Org", slug="test-org")
    other_organization = Organization(name="Other Org", slug="other-org")
    db_session.add_all([organization, other_organization])
    db_session.flush()
    engineering = Team(organization_id=organization.id, name="Engineering", slug="engineering")
    product = Team(organization_id=organization.id, name="Product", slug="product")
    other_team = Team(organization_id=other_organization.id, name="Operations", slug="operations")
    db_session.add_all([engineering, product, other_team])
    db_session.flush()

    password_hash = hash_password("Password123!")
    hr = User(
        organization_id=organization.id,
        team_id=None,
        email="hr@example.com",
        full_name="HR Admin",
        password_hash=password_hash,
        role="hr_admin",
    )
    employee = User(
        organization_id=organization.id,
        team_id=engineering.id,
        email="employee@example.com",
        full_name="Test Employee",
        password_hash=password_hash,
        role="employee",
    )
    other_employee = User(
        organization_id=organization.id,
        team_id=engineering.id,
        email="other@example.com",
        full_name="Other Employee",
        password_hash=password_hash,
        role="employee",
    )
    other_hr = User(
        organization_id=other_organization.id,
        team_id=None,
        email="other.hr@example.com",
        full_name="Other HR",
        password_hash=password_hash,
        role="hr_admin",
    )
    db_session.add_all([hr, employee, other_employee, other_hr])
    db_session.commit()
    return {
        "organization": organization,
        "other_organization": other_organization,
        "engineering": engineering,
        "product": product,
        "other_team": other_team,
        "hr": hr,
        "employee": employee,
        "other_employee": other_employee,
        "other_hr": other_hr,
    }
