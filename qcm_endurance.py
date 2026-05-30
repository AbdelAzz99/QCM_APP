import pandas as pd
import random

"""
------------------
Auteur : Léo Goffin

Un grand merci à Mathilde Cognet, Armelle Piret, Léo Brusten et Noreen Chau pour leur aide précieuse
sans qui le quiz n'aurait pas vraiment de valeur.

------------------

Le quiz et le tableau excel "grandqcm.xlsx" ou "petitqcm.xlsx" doivent être dans le même dossier. Si le problème 
persiste veuillez utiliser VScode ou Spider et télécharger la bibliothèque pandas (et random) avec :

pip install pandas
pip install random

Les tableaux ne doivent pas être ouvert avant le démarrage du quiz.

------------------
"""


random.seed()

def load_questions(excel_file):
    try:
        return pd.read_excel(excel_file)
    except FileNotFoundError:
        print(f"Fichier {excel_file} introuvable.")
        return None

def ask_question(row, number):
    print(f"\n {number+1}. {row['question']}  (Question N°{row['Number']})\n")
    
    choices = [
        (row['choice1'], 1),
        (row['choice2'], 2),
        (row['choice3'], 3),
        (row['choice4'], 4),
    ]
    
    random.shuffle(choices)

    for i, (text, _) in enumerate(choices, 1):
        print(f"{i}. {text}")
    print("\n")
    for new_index, (_, original_index) in enumerate(choices, 1):
        if original_index == row['answer']:
            correct_answer = new_index
            break

    while True:
        user_input = input("Votre réponse : ")

        if user_input == "sup":    
            return user_input , correct_answer  
        
        elif 1 <= int(user_input) <= 4 :                 
            return int(user_input) , correct_answer    
        
        else :
            print("Entrée invalide")

def delete_question(excel_file,row):
    df = load_questions(excel_file)
    number = row['Number']
    if df is None:
        return
    
    if number not in df['Number'].values:
        print("Numéro non trouvé.")
        return
    
    else : 
        print(f"Es tu sur de vouloir supprimer la question (oui/non)?")
        print(f"\n {row['question']}  (Question N°{row['Number']})\n")
        if input("Choix :") == "oui" :
            df = df[df['Number'] != number]
            df.to_excel(excel_file, index=False)

            print(f"Question N°{number} supprimée avec succès.\n")
        else : print(f"Question conservée.\n")


def run_quiz(excel_file):
    df = load_questions(excel_file)
    if df is None:
        return
    total_questions = len(df)
    print(f"\n")
    print(f"---- Quiz de Matières premières et conception durable ----")
    print(f"Utilisez les nombres de 1 à 4 pour répondre\n")
    print(f"3 erreurs et c'est la porte !")
    
    n = total_questions

    print(f"Génération d'un quiz authentique...\n")
    print(f"\n")
    df_shuffled = df.sample(frac=1).reset_index(drop=True)
    df_quiz = df_shuffled.head(n)

    score = 0
    strike = 3
    for i, (_, row) in enumerate(df_quiz.iterrows()):
        a, b = ask_question(row, i)

        if a == "sup":
            delete_question(excel_file,row)

        elif a == b :
            print("✅ Bonne réponse !")
            score += 1
        else:
            strike -= 1
            print(f"❌ Mauvaise réponse. Réponse : {b}\n")
            print(f"Vies restantes : {strike}\n")
        if strike == 0 : 
            print(f"Perduuu ! \n")
            break

    print(f"\n🎯 Score final : {score}\n")



if __name__ == "__main__":
    run_quiz("grandqcm.xlsx")
