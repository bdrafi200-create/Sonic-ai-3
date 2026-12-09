package com.sonicai.control.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

@Database(
    entities = [MessageEntity::class, MemoryEntity::class, TaskEntity::class, ActivityEntity::class],
    version = 2,
    exportSchema = true
)
abstract class SonicDatabase : RoomDatabase() {
    abstract fun dao(): SonicDao

    companion object {
        /** v1 stored memories without a category column. */
        val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE memories ADD COLUMN category TEXT NOT NULL DEFAULT 'note'")
                db.execSQL("ALTER TABLE memories ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0")
            }
        }

        @Volatile private var instance: SonicDatabase? = null

        fun get(context: Context): SonicDatabase = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(context.applicationContext, SonicDatabase::class.java, "sonic.db")
                .addMigrations(MIGRATION_1_2)
                .build()
                .also { instance = it }
        }
    }
}
