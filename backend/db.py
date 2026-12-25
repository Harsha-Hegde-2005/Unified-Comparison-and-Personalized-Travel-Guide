import os
from sqlalchemy import create_engine, Column, Integer, String, Float, ForeignKey, Boolean, LargeBinary, event, text
from sqlalchemy.orm import declarative_base, sessionmaker, relationship

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./unified_transit.db")

# Fix Render's legacy postgres:// scheme and driver selection for SQLAlchemy 2.0
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)
elif DATABASE_URL.startswith("postgresql://") and not DATABASE_URL.startswith("postgresql+"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)

connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

try:
    engine = create_engine(DATABASE_URL, connect_args=connect_args)
    if not DATABASE_URL.startswith("sqlite"):
        with engine.connect() as test_conn:
            pass
        print("[db.py] Connected to PostgreSQL successfully!")
except Exception as e:
    print(f"[db.py] Warning: Database connection failed ({e}). Falling back to local SQLite.")
    DATABASE_URL = "sqlite:///./unified_transit.db"
    connect_args = {"check_same_thread": False}
    engine = create_engine(DATABASE_URL, connect_args=connect_args)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Enable foreign keys for SQLite
if DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=True)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="user", nullable=False)

    journeys = relationship("Journey", back_populates="user", cascade="all, delete-orphan")
    vehicles = relationship("Vehicle", back_populates="user", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="user", cascade="all, delete-orphan")
    scheduled_rides = relationship("ScheduledRide", back_populates="user", cascade="all, delete-orphan")

class Journey(Base):
    __tablename__ = "journeys"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    from_stop = Column(String, nullable=False)
    to_stop = Column(String, nullable=False)
    mode = Column(String, nullable=False)
    cost = Column(Integer, nullable=False)
    duration = Column(Integer, nullable=False)
    distance = Column(Float, nullable=False)
    date = Column(String, nullable=False)
    is_saved = Column(Boolean, default=False, nullable=False)
    custom_name = Column(String, nullable=True)
    is_completed = Column(Boolean, default=False, nullable=False)
    gps_verified = Column(Boolean, default=False, nullable=False)
    gps_start_lat = Column(Float, nullable=True)
    gps_start_lng = Column(Float, nullable=True)
    gps_end_lat = Column(Float, nullable=True)
    gps_end_lng = Column(Float, nullable=True)
    completed_at = Column(String, nullable=True)

    user = relationship("User", back_populates="journeys")

class Vehicle(Base):
    __tablename__ = "vehicles"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String, nullable=False)
    fuel_type = Column(String, nullable=False)  # Petrol, Diesel, EV, CNG
    efficiency = Column(Float, nullable=False)  # mileage

    user = relationship("User", back_populates="vehicles")

USER_DOC_RESERVED_QUOTA_BYTES = int(os.environ.get("DOC_USER_QUOTA_BYTES", 10 * 1024 * 1024))  # 10 MB per user


class Document(Base):
    __tablename__ = "documents"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    doc_type = Column(String, nullable=False)  # licence, rc, insurance, puc
    doc_number = Column(String, nullable=False)
    expiry_date = Column(String, nullable=False)  # YYYY-MM-DD
    file_path = Column(String, nullable=False)
    file_size_bytes = Column(Integer, default=0, nullable=False)
    mime_type = Column(String, nullable=True)
    file_data = Column(LargeBinary, nullable=True)  # Persistent cloud DB binary storage across restarts
    cloud_url = Column(String, nullable=True)       # Optional external cloud object URL (S3 / R2)
    storage_provider = Column(String, default="cloud_db", nullable=False)
    uploaded_at = Column(String, nullable=True)

    user = relationship("User", back_populates="documents")

class ScheduledRide(Base):
    __tablename__ = "scheduled_rides"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    ride_date = Column(String, nullable=False)  # YYYY-MM-DD
    ride_time = Column(String, nullable=True)   # HH:MM
    from_stop = Column(String, nullable=True)
    to_stop = Column(String, nullable=True)
    mode = Column(String, nullable=True)
    note = Column(String, nullable=False)
    completed = Column(Boolean, default=False, nullable=False)

    user = relationship("User", back_populates="scheduled_rides")

def _ensure_column_migrations():
    """Safely add newly introduced columns on existing SQLite/Postgres tables."""
    journey_cols = [
        ("is_completed", "BOOLEAN NOT NULL DEFAULT 0", "BOOLEAN NOT NULL DEFAULT FALSE"),
        ("gps_verified", "BOOLEAN NOT NULL DEFAULT 0", "BOOLEAN NOT NULL DEFAULT FALSE"),
        ("gps_start_lat", "FLOAT", "DOUBLE PRECISION"),
        ("gps_start_lng", "FLOAT", "DOUBLE PRECISION"),
        ("gps_end_lat", "FLOAT", "DOUBLE PRECISION"),
        ("gps_end_lng", "FLOAT", "DOUBLE PRECISION"),
        ("completed_at", "VARCHAR", "VARCHAR"),
    ]
    doc_cols = [
        ("file_size_bytes", "INTEGER NOT NULL DEFAULT 0", "INTEGER NOT NULL DEFAULT 0"),
        ("mime_type", "VARCHAR", "VARCHAR"),
        ("file_data", "BLOB", "BYTEA"),
        ("cloud_url", "VARCHAR", "VARCHAR"),
        ("storage_provider", "VARCHAR NOT NULL DEFAULT 'cloud_db'", "VARCHAR NOT NULL DEFAULT 'cloud_db'"),
        ("uploaded_at", "VARCHAR", "VARCHAR"),
    ]
    user_cols = [
        ("role", "VARCHAR NOT NULL DEFAULT 'user'", "VARCHAR NOT NULL DEFAULT 'user'"),
    ]
    is_sqlite = DATABASE_URL.startswith("sqlite")
    with engine.begin() as conn:
        for table_name, cols in (("users", user_cols), ("journeys", journey_cols), ("documents", doc_cols)):
            if is_sqlite:
                existing = {row[1] for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()}
                for col_name, sqlite_def, _ in cols:
                    if col_name not in existing:
                        conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {sqlite_def}"))
            else:
                for col_name, _, pg_def in cols:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN IF NOT EXISTS {col_name} {pg_def}"))


def init_db():
    Base.metadata.create_all(bind=engine)
    _ensure_column_migrations()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
