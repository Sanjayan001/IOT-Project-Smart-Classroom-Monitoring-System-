import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.cluster import KMeans
from sklearn.tree import DecisionTreeClassifier
import joblib
import warnings
warnings.filterwarnings('ignore')

print("Loading dataset...")
df = pd.read_csv('smartclassroom_synthetic_7days_ml_training.csv')

# 1. Preprocessing
df['motion_numeric'] = df['motion'].apply(lambda x: 1 if x == 'Motion' else 0)
features = ['air_quality', 'temperature_c', 'humidity_percent', 'light_lux', 'students', 'motion_numeric']
X = df[features]

print("Training Model 1: Isolation Forest (Anomaly Detection)...")
iso_forest = IsolationForest(contamination=0.05, random_state=42)
iso_forest.fit(X)

print("Training Model 2: K-Means (Behavior Pattern Analysis)...")
# Grouping the classroom into 3 distinct behavioral states
kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
kmeans.fit(X)

print("Training Model 3: Decision Tree (Learned Threshold Alerts)...")
# Using the pre-existing dataset labels to learn dynamic thresholds instead of hard-coded IF statements
# Assuming 'comfort_label' or 'alert_label' exists in your synthetic CSV. We will use comfort_label.
if 'comfort_label' in df.columns:
    target_col = 'comfort_label'
elif 'alert_label' in df.columns:
    target_col = 'alert_label'
else:
    # Fallback derived target if labels are missing
    df['derived_target'] = df.apply(lambda row: "Critical Air" if row['air_quality'] > 150 else ("High Temp" if row['temperature_c'] > 28 else "Optimal"), axis=1)
    target_col = 'derived_target'

dt_classifier = DecisionTreeClassifier(max_depth=4, random_state=42)
dt_classifier.fit(X, df[target_col])

# Package and save the entire pipeline
ml_pipeline = {
    'anomaly': iso_forest,
    'clustering': kmeans,
    'thresholds': dt_classifier
}

joblib.dump(ml_pipeline, 'smartclass_ml_pipeline.pkl')
print("Success! Multi-model pipeline saved to smartclass_ml_pipeline.pkl.")