import os
import queue
import urllib.parse
import pymysql
import json

class Database:
    def __init__(self, connection_string=None):
        self.connection_string = connection_string or os.getenv(
            "DATABASE_URL", 
            "mysql://root:@localhost:3306/leadforge"
        )
        print(f"Initializing MySQL connection pool...")
        
        # Parse connection string
        # Expected formats: 
        # mysql://user:password@host:port/db
        # mysql+pymysql://user:password@host:port/db
        url = urllib.parse.urlparse(self.connection_string)
        
        self.host = url.hostname or "localhost"
        self.port = url.port or 3306
        self.user = url.username or "root"
        # URL unquote password in case of special characters
        self.password = urllib.parse.unquote(url.password or "")
        
        # Database name is the path without leading slash
        self.database = url.path.lstrip("/") or "leadforge"

        # Create connection pool
        self.pool = queue.Queue(maxsize=20)
        self.min_conn = 1
        self.max_conn = 20
        self.current_connections = 0

        # Try to connect once to verify details and create the database if not exists
        try:
            temp_conn = pymysql.connect(
                host=self.host,
                port=self.port,
                user=self.user,
                password=self.password,
                charset='utf8mb4'
            )
            cursor = temp_conn.cursor()
            # Create database if it doesn't exist
            cursor.execute(f"CREATE DATABASE IF NOT EXISTS {self.database}")
            temp_conn.commit()
            cursor.close()
            temp_conn.close()
            print(f"[OK] Database '{self.database}' verified/created successfully")
        except Exception as e:
            print("\n" + "="*80)
            print(f"[DATABASE ERROR] Could not connect to MySQL server at {self.host}:{self.port} as user '{self.user}'.")
            print("Please verify that:")
            print("1. Your MySQL server is running.")
            print("2. The credentials are correct. You can configure them in backend/.env using the DATABASE_URL variable.")
            print("   Example: DATABASE_URL=mysql://root:your_password@localhost:3306/leadforge")
            print("="*80 + "\n")
            raise e

        # Initialize connection pool with minimum connections
        for _ in range(self.min_conn):
            try:
                self.pool.put(self._create_connection())
                self.current_connections += 1
            except Exception as e:
                print(f"Failed to pre-populate connection pool: {e}")
                raise e

    def _create_connection(self):
        return pymysql.connect(
            host=self.host,
            port=self.port,
            user=self.user,
            password=self.password,
            database=self.database,
            charset='utf8mb4',
            cursorclass=pymysql.cursors.DictCursor
        )

    def get_conn(self):
        try:
            # Try to get connection from queue without blocking
            return self.pool.get_nowait()
        except queue.Empty:
            # If queue is empty, create a new connection if we haven't reached max_conn
            if self.current_connections < self.max_conn:
                self.current_connections += 1
                return self._create_connection()
            # Otherwise, block until a connection is returned to the pool
            return self.pool.get(block=True, timeout=10)

    def put_conn(self, conn):
        try:
            # Ping connection to check if it's still alive, reconnect if dead
            conn.ping(reconnect=True)
            self.pool.put_nowait(conn)
        except queue.Full:
            conn.close()
            self.current_connections -= 1
        except Exception:
            # Connection is broken, discard it and decrement connection count
            try:
                conn.close()
            except Exception:
                pass
            self.current_connections -= 1

    def query(self, sql, params=None):
        # Translate PostgreSQL parameter format %s (if any) or keep it since pymysql uses %s as well
        # PyMySQL uses %s for placeholders, so no parameter translation is needed!
        conn = self.get_conn()
        cursor = conn.cursor()
        try:
            cursor.execute(sql, params)
            rows = cursor.fetchall() or []
            
            # Map Row values to correct type if they contain JSON strings that should be dicts/lists
            # We automatically parse string columns that look like JSON array/object if we want,
            # or handle it in routing. Pymysql returns DictCursor which is standard dicts!
            # Convert JSON column strings to Python objects if they were fetched as strings in old MySQL versions,
            # but PyMySQL automatically decodes JSON columns to python lists/dicts in modern MySQL.
            # To be safe, we can leave it to the caller or do basic cleanup:
            processed_rows = []
            for r in rows:
                row_dict = dict(r)
                # Parse JSON fields if they are strings (like log, platforms, services_selected, service_tags)
                for key in ["log", "platforms", "services_selected", "service_tags"]:
                    if key in row_dict and isinstance(row_dict[key], str):
                        try:
                            row_dict[key] = json.loads(row_dict[key])
                        except Exception:
                            pass
                processed_rows.append(row_dict)

            conn.commit()

            class QueryResult:
                def __init__(self, rows, row_count):
                    self.rows = rows
                    self.rowCount = row_count

            return QueryResult(processed_rows, cursor.rowcount)
        except Exception as e:
            conn.rollback()
            raise e
        finally:
            cursor.close()
            self.put_conn(conn)

    def close(self):
        while not self.pool.empty():
            try:
                conn = self.pool.get_nowait()
                conn.close()
            except Exception:
                pass
        self.current_connections = 0
